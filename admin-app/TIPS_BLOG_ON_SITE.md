# Tips and blog posts on the site (Blogger)

From 2026-12-23 the admin apps put every tip and blog post that is shown in the app on the blog too
(www.rannashikhun.com), published, and keep it in step: editing updates the same post, hiding turns it back into a
Blogger draft (off the site), deleting moves it to Blogger's trash. Code: `src/lib/postSite.ts`.

## How the theme can find them
- **Labels:** exactly one label per post: `টিপস` for a tip, `ব্লগ` for a blog post. No category label, so they never
  appear under a recipe category. Feeds: `/feeds/posts/default/-/টিপস?alt=json` and `/feeds/posts/default/-/ব্লগ?alt=json`;
  pages: `/search/label/টিপস` and `/search/label/ব্লগ`.
- **Recipe lists should leave them out:** a recipe post has `<div class="rs-recipe" …>`; these have `<div class="rs-post" …>`.
  The phone app only reads `rs-recipe`, so it already skips them.
- **Title:** the Bangla title. **Link:** made once from an English name (the draft's name, or the title written in
  English letters), e.g. `/2026/12/mach-bhajar-tips.html`, like recipes.

## Post body (format 1)
```html
<div class="rs-post" data-rs-type="tip" data-rs-format="1" data-rs-id="tip-<id>">   <!-- "blog" / "blog-<id>" for a blog post -->
  <img class="rs-post-cover" src="https://…" alt="<title>" />     <!-- only when there is a picture (Google Drive link) -->
  <p class="rs-post-summary">short summary (tip) or excerpt (blog)</p>   <!-- only when not empty -->
  <ul class="rs-post-meta">                                          <!-- only the items that have a value -->
    <li data-key="category"><b>বিষয়:</b> <span class="rs-v">রান্নার কৌশল</span></li>
    <li data-key="readTime"><b>পড়তে সময়:</b> <span class="rs-v">২ মিনিট</span></li>
    <li data-key="authorName"><b>লেখক:</b> <span class="rs-v">রান্না শিখুন</span></li>   <!-- blog posts only -->
  </ul>
  <div class="rs-post-body">
    <p>paragraph one<br />a second line of the same paragraph</p>
    <p>paragraph two</p>
  </div>
</div>
```
All text is HTML-escaped. `data-rs-id` never changes for a post (it comes from the app's database id), so the theme
can use it as a stable key. For list cards: picture = `.rs-post-cover` (or Blogger's own thumbnail of it), text =
`.rs-post-summary`.
