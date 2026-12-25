# v29 rollback (2026-12-25 ~18:06Z)

What v29 does: on tip and blog reading pages (body.rs-read) the related posts row
becomes a grid of 6 (mobile 2 columns, PC 3 columns) with an orange
"<category> বিভাগের সব টিপস/পোস্ট" button below. Recipe pages untouched.

Installed from Claude's own cloud browser (owner's Chrome was not connected),
so there is NO full-theme backup this time.

## Undo
1. Blogger > Theme > Edit HTML.
2. Go to the very end, just above `</body>`.
3. Delete the block that starts with `<style>` + `/* v29 (2026-12-25)` and ends
   with `//]]></script>` (55 lines, exactly the contents of v29-paste.txt).
4. Save. The site goes back to v28 (side-scroll row of up to 10, arrows on PC).
