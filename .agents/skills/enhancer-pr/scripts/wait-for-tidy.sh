#!/usr/bin/env bash
# Usage: wait-for-tidy.sh <pr> [timeout in minutes, default 30]
# Exit codes: 0 ready, 1 something to fix, 2 no verdict in time, 3 GitHub did not answer.
set -euo pipefail

REPO="enhancer-app/enhancer"
BOT="peepo-review"
PR="${1:?Usage: wait-for-tidy.sh <pr> [minutes]}"
DEADLINE=$((SECONDS + ${2:-30} * 60))

# A dropped connection must not look like a verdict.
gh() {
	local delay
	for delay in 5 10 20 40 0; do
		command gh "$@" && return
		sleep "$delay"
	done
	echo "GitHub did not answer. This is not a verdict, run the script again." >&2
	exit 3
}

while true; do
	SHA=$(gh pr view "$PR" -R "$REPO" --json headRefOid --jq .headRefOid)
	STATUS=$(gh pr view "$PR" -R "$REPO" --json comments \
		--jq "[.comments[] | select(.author.login == \"$BOT\") | .body | select(contains(\"tidy:status\"))] | last // \"\"")
	PENDING=$(gh pr view "$PR" -R "$REPO" --json statusCheckRollup \
		--jq '[.statusCheckRollup[] | select((.status // "COMPLETED") != "COMPLETED" or .state == "PENDING")] | length')
	[[ "$STATUS" == *"Reviewed commit \`${SHA:0:7}\`"* && "$PENDING" == 0 ]] && break
	if ((SECONDS > DEADLINE)); then
		echo "No verdict for ${SHA:0:7} yet. Checks still running: $PENDING. Last status from tidy:"
		echo "${STATUS:-none}"
		exit 2
	fi
	sleep 20
done

FAILED=$(gh pr view "$PR" -R "$REPO" --json statusCheckRollup --jq '.statusCheckRollup[]
	| select((.conclusion // .state) | IN("FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED"))
	| "- \(.name // .context): \(.detailsUrl // .targetUrl)"')
REVIEW=$(gh pr view "$PR" -R "$REPO" --json reviews \
	--jq "[.reviews[] | select(.author.login == \"$BOT\" and .commit.oid == \"$SHA\") | .body] | last // \"\"")
THREADS=$(gh api graphql -F number="$PR" -f owner="${REPO%/*}" -f name="${REPO#*/}" -f query='
	query($owner: String!, $name: String!, $number: Int!) {
		repository(owner: $owner, name: $name) {
			pullRequest(number: $number) {
				reviewThreads(first: 100) {
					nodes { id isResolved path line comments(first: 100) { nodes { databaseId author { login } body } } }
				}
			}
		}
	}' --jq '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved | not)
	| "## \(.path):\(.line // "outdated")\nthread \(.id), comment \(.comments.nodes[0].databaseId)\n"
	+ ([.comments.nodes[] | "\(.author.login): \(.body)\n"] | join("\n"))')

echo "Commit: $SHA"
echo "Verdict: $(head -n 1 <<<"$STATUS")"
printf '\nFailed checks:\n%s\n' "${FAILED:-none}"
printf '\nOpen threads:\n%s\n' "${THREADS:-none}"
printf '\nReview:\n%s\n' "${REVIEW:-none}"

[[ "$STATUS" == *"Ready to merge"* && -z "$FAILED" && -z "$THREADS" ]]
