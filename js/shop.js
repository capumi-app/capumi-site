/* THE SHOP: everything that changes on launch day is in these four lines, and nowhere else.
   While onSale is false, every main button leads to the waitlist. */
var SHOP = {
  onSale: false,                      // change to true on launch day
  price: 'Price to be announced',     // PLACEHOLDER. For example 'A$29'
  buyLink: '',                        // PLACEHOLDER. The Payhip address, starting with https://
  downloadLink: ''                    // PLACEHOLDER. The address of the installer, starting with https://
};

(function () {
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var ok = function (link) { return /^https:\/\//.test(link); };
  all('[data-price]').forEach(function (el) { el.textContent = SHOP.price; });
  if (!SHOP.onSale) return;
  if (ok(SHOP.downloadLink)) all('[data-main-button]').forEach(function (a) { a.textContent = 'Try it free'; a.href = SHOP.downloadLink; });
  if (ok(SHOP.buyLink)) all('[data-buy-button]').forEach(function (a) { a.href = SHOP.buyLink; a.hidden = false; });
})();
