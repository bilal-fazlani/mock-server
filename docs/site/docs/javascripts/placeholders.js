(function () {
  var PLACEHOLDER = /\{\{[^{}\n]*\}\}/g;

  function textNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return node.parentElement.closest(".md-annotation, .ms-ph")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  // A placeholder can span several highlighter tokens, so match on the block's
  // joined text and wrap each piece of every text node a match covers.
  function mark(code) {
    var nodes = textNodes(code);
    var text = nodes.map(function (n) { return n.data; }).join("");
    var ranges = [];
    var m;
    PLACEHOLDER.lastIndex = 0;
    while ((m = PLACEHOLDER.exec(text))) ranges.push([m.index, m.index + m[0].length]);
    if (!ranges.length) return;

    var offset = 0;
    nodes.forEach(function (node) {
      var start = offset;
      var end = offset + node.data.length;
      offset = end;
      var pieces = ranges
        .filter(function (r) { return r[0] < end && r[1] > start; })
        .map(function (r) { return [Math.max(r[0], start) - start, Math.min(r[1], end) - start]; });
      for (var i = pieces.length - 1; i >= 0; i--) {
        var piece = node.splitText(pieces[i][0]);
        piece.splitText(pieces[i][1] - pieces[i][0]);
        var span = document.createElement("span");
        span.className = "ms-ph";
        piece.parentNode.replaceChild(span, piece);
        span.appendChild(piece);
      }
    });
  }

  document$.subscribe(function () {
    document.querySelectorAll(".md-typeset pre > code").forEach(mark);
  });
})();
