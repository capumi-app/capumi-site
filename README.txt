Capumi landing page

These are the finished files of the page: index.html, css/site.css, js/ui.js and js/scene.js.
They are plain HTML, CSS and JavaScript with no build step.

1. The waitlist
   - Both email boxes already send to your Formspree form (formspree.io/f/mnpvvgvj).
   - Signups show up in your Formspree dashboard under that form.
   - The first time someone signs up, Formspree may email you to confirm the form. Click that once.

2. Put it on capumi.app (GitHub Pages)
   - Open the GitHub repository that serves capumi.app.
   - Keep the file called CNAME in that repository. It is what points capumi.app at the site.
     Do not delete it when you replace the old files.
   - Upload index.html, the css folder and the js folder, keeping the folders as they are,
     and replace the old index.html.
   - GitHub Pages updates a minute or two later.

3. Check it
   - Open capumi.app on your phone and your PC. Scroll the whole page once.
   - Put your own email in the waitlist box and check it shows up in Formspree.
   - Phones and low-power PCs get a lighter 3D scene (no blur, smaller shadows).
     If WebGL is off, the page still works with flat colours and no 3D.

To look at it on your own computer, run "python -m http.server" in this folder and open the
address it prints. Opening index.html straight from the disk will not run the scripts.

The 3D library (three.js) and the fonts load from public addresses, so the page needs a
connection the first time it is opened.
