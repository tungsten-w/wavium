#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Wavium contributors
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Lets an agent that runs OUTSIDE Wavium answer the messages its owner types
# inside Wavium (V4-39; server side: server/agent/chat).
#
# Wavium cannot reach into this machine: the app containers have no route in,
# and an agent on a personal Claude subscription holds credentials that have no
# business inside a container. So the agent asks rather than being told. This
# loop polls, and only when something is waiting does it start a real run and
# post the answer back.
#
# It speaks the plain-text side of the chat API, so it needs nothing but curl:
#   GET  /agent/v1/chat/-/pending   the waiting messages (and marks them taken)
#   POST /agent/v1/chat/-/say       the body is what the agent says
#   POST /agent/v1/chat/-/trace     the run as it happens (V4-40)
#
# The owner watches the run in Wavium like a terminal (V4-40). This script
# still parses no JSON: the CLI is asked for `--output-format stream-json` and
# the lines are piped straight through to /trace, where the server reads both
# the steps and the final answer off them. So a streaming run says nothing
# itself -- the server already did -- and only a failure is spoken here.
# WAVIUM_CHAT_STREAM=0 goes back to one answer at the end.
#
# Install (nothing here installs itself):
#   WAVIUM_URL=https://wavium.example:8443 \
#   WAVIUM_AGENT_TOKEN_FILE=$HOME/claude-mail/token \
#   WAVIUM_AGENT=claude-mail \
#   services/agentchat/chat-loop.sh
# Under `systemd --user`, or from cron with @reboot. One at a time: it takes a
# lock and leaves quietly if another copy holds it.
#
# It never deletes anything, never sends mail, and writes only its own files
# (lock, session id, log) under WAVIUM_CHAT_DIR.
set -uo pipefail

URL=${WAVIUM_URL:?set WAVIUM_URL, e.g. https://wavium.example:8443}
AGENT=${WAVIUM_AGENT:-claude-mail}
TOKEN_FILE=${WAVIUM_AGENT_TOKEN_FILE:?set WAVIUM_AGENT_TOKEN_FILE (a file holding the agent token)}
DIR=${WAVIUM_CHAT_DIR:-$HOME/.wavium-chat/$AGENT}
EVERY=${WAVIUM_CHAT_EVERY:-10}
# A run must have time to read mail and think; brief.sh uses the same budget.
RUN_TIMEOUT=${WAVIUM_CHAT_TIMEOUT:-900}
# A poll is a tiny request and must never hang the loop.
POLL_TIMEOUT=${WAVIUM_CHAT_POLL_TIMEOUT:-20}
# 1 = answer at most one batch and exit (a cron line, or a test).
ONCE=${WAVIUM_CHAT_ONCE:-0}
CLAUDE_BIN=${CLAUDE_BIN:-$(command -v claude 2>/dev/null)}
CLAUDE_BIN=${CLAUDE_BIN:-$HOME/.npm-global/bin/claude}
# Extra curl options, e.g. --cacert for a private CA. Never put the token here.
CURL_OPTS=${WAVIUM_CURL_OPTS:-}
# 1 = show the run in Wavium as it happens. 0 = one answer at the end (V4-39).
STREAM=${WAVIUM_CHAT_STREAM:-1}
# Lines buffered before a batch is forwarded, and how long a half-full batch
# waits. Small enough to look live, big enough not to be one request per word.
TRACE_BATCH=${WAVIUM_CHAT_TRACE_BATCH:-40}
TRACE_FLUSH=${WAVIUM_CHAT_TRACE_FLUSH:-1}

mkdir -p "$DIR" || exit 1
LOG=$DIR/chat.log
SESSION_FILE=$DIR/session
log() { printf '%s %s\n' "$(date '+%F %T')" "$*" >> "$LOG"; }

[ -r "$TOKEN_FILE" ] || { log "FATAL token file unreadable: $TOKEN_FILE"; exit 1; }

# One loop at a time. chat_poll already hands a message to one caller only, so
# this is about not running two Claude sessions for the same work.
exec 9> "$DIR/loop.lock"
if ! flock -n 9; then
  log "another loop holds the lock, leaving"
  exit 0
fi
BATCH=$DIR/batch
trap 'rm -f "$DIR/out" "$DIR/in" "$BATCH" "$DIR/answered" "$DIR/streamed"' EXIT

# The token is read per call and never appears on a command line (ps shows those).
auth() { printf 'Authorization: Bearer %s' "$(cat "$TOKEN_FILE")"; }

# Waiting messages on stdout; non-zero when the call itself failed.
pending() {
  # shellcheck disable=SC2086
  curl -fsS --max-time "$POLL_TIMEOUT" $CURL_OPTS -H "$(auth)" "$URL/agent/v1/chat/-/pending"
}

say() {
  printf '%s' "$1" > "$DIR/out"
  # shellcheck disable=SC2086
  if ! curl -fsS --max-time "$POLL_TIMEOUT" $CURL_OPTS -H "$(auth)" \
      -H 'Content-Type: text/plain; charset=utf-8' \
      --data-binary "@$DIR/out" "$URL/agent/v1/chat/-/say" > /dev/null; then
    log "WARN could not say it back"
  fi
  rm -f "$DIR/out"
}

# One batch of stream-json lines, forwarded as it is. The answer comes back as
# plain text ("stored=<n> answered=<0|1>"), so `case` is all the parsing needed.
# A lost batch is only a gap in what the owner watches, so it is retried once
# and then dropped rather than growing without end.
flush_trace() {
  local resp try
  [ -s "$BATCH" ] || return 0
  for try in 1 2; do
    # shellcheck disable=SC2086
    if resp=$(curl -fsS --max-time "$POLL_TIMEOUT" $CURL_OPTS -H "$(auth)" \
        -H 'Content-Type: application/x-ndjson' \
        --data-binary "@$BATCH" "$URL/agent/v1/chat/-/trace?run=$RUN"); then
      case "$resp" in *answered=1*) : > "$DIR/answered" ;; esac
      case "$resp" in stored=0\ *) ;; *) : > "$DIR/streamed" ;; esac
      : > "$BATCH"
      return 0
    fi
  done
  log "WARN a batch of the trace did not reach Wavium"
  : > "$BATCH"
  return 1
}

# stdin is the CLI's stream-json. Forward it in batches, and every
# TRACE_FLUSH seconds even when the batch is not full: a run that thinks for a
# minute must still show that it is thinking.
forward() {
  local n=0 line rc
  : > "$BATCH"
  while :; do
    if IFS= read -r -t "$TRACE_FLUSH" line; then
      printf '%s\n' "$line" >> "$BATCH"
      n=$((n + 1))
      if [ "$n" -ge "$TRACE_BATCH" ]; then flush_trace; n=0; fi
    else
      rc=$?
      # A last line with no newline still counts.
      [ -n "$line" ] && printf '%s\n' "$line" >> "$BATCH"
      flush_trace
      n=0
      # Over 128 is the read timing out; anything else is the end of the run.
      [ "$rc" -gt 128 ] || break
    fi
  done
  flush_trace
}

SESSION=''
RESUME=()
RUN=''

uuid() { cat /proc/sys/kernel/random/uuid 2>/dev/null || printf '%s-%s' "$$" "$(date +%s)"; }

# The same conversation across messages, so "and the second one?" means
# something. A new id when there is nothing to resume.
start_session() {
  SESSION=$(cat "$SESSION_FILE" 2>/dev/null)
  if [ -n "$SESSION" ]; then
    RESUME=(--resume "$SESSION")
  else
    SESSION=$(uuid)
    RESUME=(--session-id "$SESSION")
  fi
}

prompt() {
  {
    echo "Your owner wrote to you in Wavium. Answer them, and do what they ask with your tools."
    echo "Your reply goes straight into their chat panel: no preamble, no headings, just the answer."
    echo
    printf '%s\n' "$1"
  } > "$DIR/in"
}

# A failure has to reach the person waiting, not just this log: that is the
# lesson of the brief that died silently under cron (V4-25).
fail() {
  local rc=$1
  if [ "$rc" -eq 124 ]; then
    say "I could not finish in time (${RUN_TIMEOUT}s). Ask me again, or in smaller pieces."
    log "FAIL timeout"
  elif [ "$rc" -eq 0 ]; then
    # It ran, it ended well, and it said nothing. That is not an error to
    # report as one (it used to be reported as "error 0").
    say "I ran, but I had nothing to say. Ask me again if you were expecting an answer."
    log "FAIL empty answer"
  else
    say "I could not answer just now (error $rc). The log is $LOG on the machine I run on."
    log "FAIL rc=$rc"
    # One broken session must not break every message after it.
    rm -f "$SESSION_FILE"
  fi
}

# V4-39's way: wait for the whole run, then say it. Also the fallback when the
# installed CLI does not know the streaming flags.
answer_plain() {
  local out rc
  out=$(timeout "$RUN_TIMEOUT" "$CLAUDE_BIN" -p "${RESUME[@]}" --agent "$AGENT" < "$DIR/in" 2>>"$LOG")
  rc=$?
  if [ "$rc" -eq 0 ] && [ -n "$out" ]; then
    printf '%s' "$SESSION" > "$SESSION_FILE"
    say "$out"
    log "answered (${#out} chars)"
    return 0
  fi
  fail "$rc"
  return 1
}

# V4-40: the run goes to Wavium as it happens, and the server reads the answer
# off the last line. Nothing here looks inside a line.
answer_stream() {
  local rc
  RUN=$(uuid)
  rm -f "$DIR/answered" "$DIR/streamed"
  timeout "$RUN_TIMEOUT" "$CLAUDE_BIN" -p "${RESUME[@]}" --agent "$AGENT" \
    --output-format stream-json --include-partial-messages --verbose \
    < "$DIR/in" 2>>"$LOG" | forward
  rc=${PIPESTATUS[0]}
  if [ "$rc" -eq 0 ] && [ -f "$DIR/answered" ]; then
    printf '%s' "$SESSION" > "$SESSION_FILE"
    log "answered while running (run $RUN)"
    return 0
  fi
  # Not one line was accepted: an older CLI that does not know these flags, or
  # a Wavium that was unreachable throughout. Answer the old way instead of
  # telling the owner their agent is broken.
  if [ ! -f "$DIR/streamed" ]; then
    log "WARN nothing streamed (rc=$rc), answering the plain way"
    return 2
  fi
  if [ "$rc" -eq 0 ]; then
    say "I finished, but what I said did not reach Wavium. The log is $LOG on the machine I run on."
    log "FAIL stream ended with no answer"
    return 1
  fi
  fail "$rc"
  return 1
}

answer() {
  local rc
  start_session
  prompt "$1"
  if [ "$STREAM" = 1 ]; then
    answer_stream
    rc=$?
    [ "$rc" -eq 2 ] && { answer_plain; rc=$?; }
  else
    answer_plain
    rc=$?
  fi
  rm -f "$DIR/in"
  return "$rc"
}

log "up for $AGENT at $URL (every ${EVERY}s, once=$ONCE, stream=$STREAM)"
while :; do
  if asked=$(pending); then
    if [ -n "$asked" ]; then
      log "picked up $(printf '%s' "$asked" | grep -c '' ) line(s)"
      answer "$asked"
    fi
  else
    log "WARN pending failed"
  fi
  [ "$ONCE" = 1 ] && break
  sleep "$EVERY"
done
