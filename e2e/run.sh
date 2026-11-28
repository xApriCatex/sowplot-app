#!/bin/bash
# Robot run of the real Sowplot on a simulated iPhone (App Pipeline/PLAYBOOK-qa.md).
#   e2e/run.sh <path to the built .app> [output folder]
# Needs: Xcode, Maestro on PATH, python3 with Pillow.
set -uo pipefail
RUN_STARTED="$(date '+%Y-%m-%d %H:%M:%S')"  # the app log is read from here, however long the run takes
APP="$1"
OUT="${2:-e2e-out}"
HERE="$(cd "$(dirname "$0")" && pwd)"
BUNDLE=app.sowplot
# Nothing from an earlier run may be measured as if it were this one's.
rm -rf "$OUT"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
touch "$OUT/.started"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DISABLE_UPDATE_CHECK=true
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000

# The newest iOS the Mac has, on a large ordinary iPhone.
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
d = json.load(sys.stdin)["devices"]
best = None
for runtime, devs in d.items():
    m = re.search(r"iOS-(\d+)-(\d+)", runtime)
    if not m:
        continue
    ver = (int(m.group(1)), int(m.group(2)))
    for x in devs:
        n = x["name"]
        if not n.startswith("iPhone"):
            continue
        rank = (ver, "Pro Max" in n, "Pro" in n, n)
        if best is None or rank > best[0]:
            best = (rank, x["udid"], n, runtime)
if not best:
    sys.exit("no iPhone simulator on this Mac")
print(best[1])
print(best[2], best[3], file=sys.stderr)
')
test -n "$UDID" || exit 1
echo "Simulator: $UDID"
xcrun simctl shutdown "$UDID" 2>/dev/null || true
# A second try after the simulator itself died starts from a wiped phone, so flow 01 again meets a first run.
if [ "${E2E_ERASE:-0}" = 1 ]; then xcrun simctl erase "$UDID" && echo "Simulator wiped for the second try"; fi
PREFS="$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data/Library/Preferences/com.apple.Preferences"
for K in KeyboardAutocorrection KeyboardCheckSpelling KeyboardPrediction KeyboardShowPredictionBar KeyboardInlinePredictions; do
  defaults write "$PREFS" "$K" -bool NO
done
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b | tail -2
xcrun simctl install "$UDID" "$APP" || exit 1
NAME="$(basename "$APP" .app)"

container() { xcrun simctl get_app_container "$UDID" "$BUNDLE" data 2>/dev/null; }
# The app's own database, read directly: the screen saying something is not proof that anything was stored.
db() { local DATA; DATA="$(container)" || return 1; find "$DATA" -name sowplot.db -type f 2>/dev/null | head -1; }
sql() { local FILE; FILE="$(db)"; [ -n "$FILE" ] && sqlite3 -readonly "$FILE" "$1" 2>&1 | tr '\n' ';'; }
# check_rows <what> <expected output> <sql>
check_rows() {
  local GOT=""
  for _ in $(seq 1 10); do
    GOT="$(sql "$3")"
    if [ "$GOT" = "$2" ]; then echo "Database: $1 (ok: $GOT)"; return 0; fi
    sleep 2
  done
  echo "FAILED: the app's database $1: got '${GOT:-no database file}', needed '$2'."
  return 1
}

# Maestro's helper on the phone never answering at all (its log ends still polling "XCUITest driver status check",
# no step ever ran) is the Mac's fault too (run 46149869567). Only the log's last lines count: every passing run
# also polls a few times while the helper starts.
driver_never_started() {
  L="$(find "$OUT/$F" -name maestro.log 2>/dev/null | head -1)"
  [ -n "$L" ] && tail -3 "$L" | grep -q "XCUITest driver status check"
}

# The flows, in order (APP-CHECKLIST 43ag): every one must exist and run, and a flow file not in this list fails.
FLOWS="01-first-run 02-plant 03-todo 04-after-restart 05-pro-locked 06-delete-bed"
FAILED=0
for X in "$HERE"/flows/*.yaml; do
  case " $FLOWS " in *" $(basename "$X" .yaml) "*) ;; *) echo "FAILED: flow $(basename "$X") is not in the list in run.sh"; FAILED=1 ;; esac
done
for F in $FLOWS; do
  FLOW="$HERE/flows/$F.yaml"
  echo "==== $F ===="
  if [ ! -f "$FLOW" ]; then echo "FAILED: flow $F.yaml is missing"; FAILED=1; continue; fi
  for TRY in 1 2; do
    maestro --device "$UDID" test "$FLOW" \
      --test-output-dir="$OUT/$F" --debug-output="$OUT/$F/debug" --flatten-debug-output \
      --format=JUNIT --output="$OUT/$F.xml"
    CODE=$?
    # Maestro's own helper on the phone dying (the phone still up, "Device became unreachable") is the robot's fault,
    # not the app's: that one flow runs once more and its second result counts.
    if [ $CODE -ne 0 ] && [ $TRY = 1 ] && { grep -rqs -e "DeviceUnreachableException" -e "Device became unreachable" -e "IOSDriverTimeoutException" "$OUT/$F" || driver_never_started; } \
       && xcrun simctl list devices | grep "$UDID" | grep -q "(Booted)"; then
      echo "ROBOT DRIVER DIED during $F (the phone is still up): running $F once more; first try kept in $F-driver-died"
      mv "$OUT/$F" "$OUT/$F-driver-died"; mv "$OUT/$F.xml" "$OUT/$F-driver-died.xml" 2>/dev/null
      continue
    fi
    break
  done
  if [ $CODE -ne 0 ]; then
    FAILED=1
    echo "FAILED: $F (exit $CODE)."
    # The simulated phone or the robot's driver dying mid-flow is the Mac's fault, not the app's (APP-CHECKLIST 43fl):
    # exit 75 so the workflow may start once more from a wiped phone. Every other failure stays a failure.
    if ! xcrun simctl list devices | grep "$UDID" | grep -q "(Booted)" ||
       grep -rqs -e "DeviceUnreachableException" -e "Device became unreachable" -e "IOSDriverTimeoutException" "$OUT/$F" || driver_never_started; then
      echo "SIMULATOR DIED during $F: the phone or the robot's driver on it stopped answering, so this run proves nothing either way."
      exit 75
    fi
    xcrun simctl io "$UDID" screenshot "$OUT/$F-at-failure.png" >/dev/null 2>&1 || true
    python3 "$HERE/failure_report.py" "$OUT/$F" "$UDID" || true
    PID="$(pgrep -f "\.app/$NAME\$" | head -1)"
    if [ -n "$PID" ]; then
      sample "$PID" 3 -file "$OUT/$F-where-the-app-stood.txt" 2>&1 | tail -2 || true
    else
      echo "The app was not running when the flow failed."
    fi
    # Every later flow needs the bed from 01 and its squares from 02.
    case "$F" in 01-*|02-*) break ;; esac
    continue
  fi
  # What the app really stored after each flow: the screen saying it is not proof that it was saved.
  case "$F" in
    01-*)
      check_rows "holds one 4 x 4 bed and no squares" "1|4|4|0;" "select count(*), max(json_extract(json, '\$.cols')), max(json_extract(json, '\$.rows')), (select count(*) from item where kind = 'planting') from item where kind = 'bed'" || { FAILED=1; break; }
      check_rows "kept the UK, south frost dates" '"04-20"|"10-25";' "select (select json from item where kind = 'setting' and id = 'lastFrost'), (select json from item where kind = 'setting' and id = 'firstFrost')" || { FAILED=1; break; } ;;
    02-*)
      check_rows "holds the two planted squares" "0|tomato;1|carrot;" "select json_extract(json, '\$.cell'), json_extract(json, '\$.crop') from item where kind = 'planting' order by 1" || { FAILED=1; break; } ;;
    03-*)
      check_rows "holds the tomato's indoor sowing ticked" "1;" "select count(*) from item where kind = 'done' and id like '%:tomato:indoor'" || FAILED=1 ;;
    04-*)
      check_rows "still holds the bed, both squares and the tick" "1|2|1;" "select (select count(*) from item where kind = 'bed'), (select count(*) from item where kind = 'planting'), (select count(*) from item where kind = 'done')" || FAILED=1 ;;
    05-*)
      # Looking at Pro changes nothing in the garden.
      check_rows "unchanged after looking at Pro" "1|2;" "select (select count(*) from item where kind = 'bed'), (select count(*) from item where kind = 'planting')" || FAILED=1 ;;
    06-*)
      check_rows "holds no bed and no square after Delete" "0|0;" "select (select count(*) from item where kind = 'bed'), (select count(*) from item where kind = 'planting')" || FAILED=1 ;;
  esac
done

if ! xcrun simctl spawn "$UDID" log show --start "$RUN_STARTED" --style compact \
  --predicate "processImagePath CONTAINS \"$NAME\"" > "$OUT/app.log" 2> "$OUT/app-log-errors.txt"; then
  echo "FAILED: collecting the app's log failed: $(head -c 300 "$OUT/app-log-errors.txt")"; FAILED=1
fi
grep -n -i -E "fatal|exception|crash|sqlite" "$OUT/app.log" | tail -40 || true
sleep 5
CRASHES="$(find "$HOME/Library/Logs/DiagnosticReports" -type f -newer "$OUT/.started" -iname "*$NAME*" 2>/dev/null)"
if [ -n "$CRASHES" ]; then
  echo "The app CRASHED during the run:"; echo "$CRASHES"
  FAILED=1
  echo "$CRASHES" | while read -r C; do cp "$C" "$OUT"/ 2>/dev/null || true; done
fi

echo "==== screenshots ===="
python3 "$HERE/check_shots.py" "$OUT" || FAILED=1
xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
if [ $FAILED -ne 0 ]; then echo "ROBOT RUN FAILED"; exit 1; fi
echo "ROBOT RUN PASSED"
