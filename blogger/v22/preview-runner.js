/* run after v22-edits.js on a live page: reloads the page with the v22 edits applied (nothing saved) */
(async () => {
const html = await fetch(location.href, { credentials: 'omit' }).then(r => r.text());
let out;
try { out = rsV22(html); } catch (e) { return 'ERR ' + e.message; }
out = out.replace('<head>', '<head><script>window.RS_V22_PREVIEW=1</script>');
document.open(); document.write(out); document.close();
return 'preview ' + html.length + ' -> ' + out.length;
})()
