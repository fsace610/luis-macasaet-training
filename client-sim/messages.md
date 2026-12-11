# Messages — Thu Dec 10

## 18:15 — to the client lead (direct message, security)
> Hi, I found a critical security issue while testing TS-204 this morning, and I'm flagging it now rather than waiting for my end-of-day status.
>
> Anyone can create and change products, brands and categories through the API **without logging in**. I changed a product's price to $0.01 with no login and read it back, then restored it. Creating a product, brand or category also works with no login, and the same works for a logged-in customer. Delete is protected; create and update are not.
>
> Details and steps: D-007. I've only tested our local copy, and everything I created or changed is restored.
>
> Who should I send this to on the dev side? It's worth checking whether production has the same gap. I'm continuing with the other tickets and will add an automated check for this to CI today.

## 18:30 — to the dev team channel (defects, not urgent)
> Hi team, two search issues from testing TS-201 and TS-202 today:
> - **D-005 (Medium):** partial names inside a word don't match once the query is 4+ characters. "lier" finds no pliers, and "hammer" misses Sledgehammer. Searches under 4 characters do match inside words, so it depends on the query length (`ProductService::searchProducts`, LIKE vs full-text).
> - **D-006 (Low):** sorting a search result changes which products show. "hammer" shows 6 results, and after Sort by price it shows 7. The sort sends the search to `/products` instead of `/products/search`.
>
> Steps and evidence are in the defect notes. Both are covered by automated checks that will flag when they're fixed.

## 20:05 — reply to the product owner (TS-203 hold)
> Thanks, I've stopped on TS-203. Nothing further will be tested or automated until the new rules are confirmed.
>
> For context, I'd already tested the current rules this morning. Three things to settle in the new rules:
> 1. **Required or optional?** Today an empty value clears the number, and a single space is saved.
> 2. **Length:** what are the minimum and maximum? Today "12" is rejected but the error only says "may only contain digits…", and the maximum is 24 characters.
> 3. **Error message:** should it say which rule failed (format vs length)?
>
> Once you confirm tomorrow, I'll retest the same day and add it to the automated suite. Is TS-203 still in this sprint, or should it move?

## 20:10 — to the client lead (plan change)
> Quick update: the PO put TS-203 (phone validation) on hold until tomorrow, because the rules are changing. I've stopped on it and sent the PO the open questions from this morning's testing.
>
> This doesn't affect today's commitment. TS-201 and TS-204 are automated and running in CI. I'll use the freed time to finish the TS-204 checks and today's write-up.

## 22:45 — to the client lead (end-of-day status)
> End-of-day status is in `client-sim/status.md`. Headline: TS-201 and TS-204 are automated and green in CI, as agreed. TS-204 found a critical security defect (D-007, sent at 18:15) that still needs a dev owner. TS-203 is on hold for the PO.
