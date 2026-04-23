(function () {
    'use strict';

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function indentStr(n, width) { return new Array(n * width + 1).join(' '); }

    function getDirectText(el) {
        var text = '';
        for (var i = 0; i < el.childNodes.length; i++) {
            var n = el.childNodes[i];
            if (n.nodeType === 3 || n.nodeType === 4) text += n.nodeValue;
        }
        return text;
    }

    function childPath(parentPath, label) {
        return parentPath ? parentPath + '.' + label : label;
    }

    function parseXml(text) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(text, 'application/xml');
        var err = doc.getElementsByTagName('parsererror')[0];
        if (err) {
            var msg = (err.textContent || 'Invalid XML').replace(/\s+/g, ' ').trim();
            throw new Error(msg);
        }
        return doc;
    }

    function buildAttrsHtml(el) {
        var out = '';
        for (var i = 0; i < el.attributes.length; i++) {
            var a = el.attributes[i];
            out += ' <span class="tok-attr">' + escapeHtml(a.name) + '</span>' +
                   '<span class="tok-punc">=</span>' +
                   '<span class="tok-attrval">"' + escapeHtml(a.value) + '"</span>';
        }
        return out;
    }

    function openTag(tagName, attrsHtml) {
        return '<span class="tok-punc">&lt;</span>' +
               '<span class="tok-tag">' + escapeHtml(tagName) + '</span>' +
               attrsHtml;
    }

    function closeTag(tagName) {
        return '<span class="tok-punc">&lt;/</span>' +
               '<span class="tok-tag">' + escapeHtml(tagName) + '</span>' +
               '<span class="tok-punc">&gt;</span>';
    }

    function renderXmlElement(el, depth, indentWidth, ctr, path) {
        var pad       = indentStr(depth, indentWidth);
        var tagName   = el.tagName;
        var attrsHtml = buildAttrsHtml(el);

        var elementChildren = [];
        var significantChildren = [];
        for (var i = 0; i < el.childNodes.length; i++) {
            var n = el.childNodes[i];
            if (n.nodeType === 1) {
                elementChildren.push(n);
                significantChildren.push(n);
            } else if (n.nodeType === 3) {
                if (n.nodeValue.trim().length) significantChildren.push(n);
            } else if (n.nodeType === 4 || n.nodeType === 8 || n.nodeType === 7) {
                significantChildren.push(n);
            }
        }

        var directText = getDirectText(el).trim();

        if (significantChildren.length === 0) {
            return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' + pad +
                   openTag(tagName, attrsHtml) +
                   '<span class="tok-punc">/&gt;</span></div>';
        }

        if (elementChildren.length === 0 && directText.length > 0) {
            return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' + pad +
                   openTag(tagName, attrsHtml) +
                   '<span class="tok-punc">&gt;</span>' +
                   '<span class="tok-text">' + escapeHtml(directText) + '</span>' +
                   closeTag(tagName) +
                   '</div>';
        }

        var groups = {};
        elementChildren.forEach(function (c) {
            (groups[c.tagName] = groups[c.tagName] || []).push(c);
        });

        var headerLn = ctr.n++;

        var childHtml = significantChildren.map(function (n) {
            if (n.nodeType === 1) {
                var siblings  = groups[n.tagName];
                var idx       = siblings.indexOf(n);
                var label     = siblings.length > 1 ? n.tagName + '[' + idx + ']' : n.tagName;
                return renderXmlElement(n, depth + 1, indentWidth, ctr, childPath(path, label));
            }
            if (n.nodeType === 3) {
                return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       indentStr(depth + 1, indentWidth) +
                       '<span class="tok-text">' + escapeHtml(n.nodeValue.trim()) + '</span></div>';
            }
            if (n.nodeType === 8) {
                return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       indentStr(depth + 1, indentWidth) +
                       '<span class="tok-comment">&lt;!--' + escapeHtml(n.nodeValue) + '--&gt;</span></div>';
            }
            if (n.nodeType === 4) {
                return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       indentStr(depth + 1, indentWidth) +
                       '<span class="tok-cdata">&lt;![CDATA[' + escapeHtml(n.nodeValue) + ']]&gt;</span></div>';
            }
            if (n.nodeType === 7) {
                return '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       indentStr(depth + 1, indentWidth) +
                       '<span class="tok-pi">&lt;?' + escapeHtml(n.target) + ' ' + escapeHtml(n.data) + '?&gt;</span></div>';
            }
            return '';
        }).join('');

        var footerLn = ctr.n++;
        var itemCount = significantChildren.length;
        var summary = itemCount + (itemCount === 1 ? ' item' : ' items');

        return '<div class="xb-block" data-path="' + escapeHtml(path) + '">' +
            '<div class="xb-line xb-header" data-ln="' + headerLn + '">' + pad +
                '<button type="button" class="xb-toggle" aria-expanded="true" aria-label="Collapse">▾</button>' +
                openTag(tagName, attrsHtml) +
                '<span class="tok-punc">&gt;</span>' +
                '<span class="xb-ellipsis"> ... ' + summary + ' &lt;/' + escapeHtml(tagName) + '&gt;</span>' +
            '</div>' +
            '<div class="xb-children">' + childHtml + '</div>' +
            '<div class="xb-line xb-footer" data-ln="' + footerLn + '">' + pad +
                closeTag(tagName) +
            '</div>' +
        '</div>';
    }

    function renderXmlDocument(doc, indentWidth, ctr) {
        var root = doc.documentElement;
        if (!root) return '';
        var out = '';
        for (var i = 0; i < doc.childNodes.length; i++) {
            var n = doc.childNodes[i];
            if (n.nodeType === 7) {
                out += '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       '<span class="tok-pi">&lt;?' + escapeHtml(n.target) + ' ' + escapeHtml(n.data) + '?&gt;</span></div>';
            } else if (n.nodeType === 8) {
                out += '<div class="xb-line" data-ln="' + (ctr.n++) + '">' +
                       '<span class="tok-comment">&lt;!--' + escapeHtml(n.nodeValue) + '--&gt;</span></div>';
            }
        }
        out += renderXmlElement(root, 0, indentWidth, ctr, root.tagName);
        return out;
    }

    function leafHtml(label, path, value, attrKey) {
        var cls = attrKey ? 'fk fk-attr' : 'fk';
        return '<li class="fleaf" data-path="' + escapeHtml(path) + '">' +
               '<span class="' + cls + '">' + escapeHtml(label) + '</span>' +
               '<span class="fv">' + escapeHtml(value) + '</span></li>';
    }

    function renderFlatElement(el, label, path) {
        var attrs = [];
        for (var i = 0; i < el.attributes.length; i++) attrs.push(el.attributes[i]);

        var elementChildren = [];
        for (var j = 0; j < el.children.length; j++) elementChildren.push(el.children[j]);

        var directText = getDirectText(el).trim();

        if (attrs.length === 0 && elementChildren.length === 0) {
            return leafHtml(label, path, directText);
        }

        var groups = {};
        elementChildren.forEach(function (c) {
            (groups[c.tagName] = groups[c.tagName] || []).push(c);
        });

        var itemCount = attrs.length + elementChildren.length + (directText ? 1 : 0);
        var hint = '{' + itemCount + '}';

        var childrenHtml = '';
        attrs.forEach(function (a) {
            childrenHtml += leafHtml('@' + a.name, path + '.@' + a.name, a.value, true);
        });
        elementChildren.forEach(function (c) {
            var siblings  = groups[c.tagName];
            var idx       = siblings.indexOf(c);
            var childLbl  = siblings.length > 1 ? c.tagName + '[' + idx + ']' : c.tagName;
            childrenHtml += renderFlatElement(c, childLbl, childPath(path, childLbl));
        });
        if (directText) {
            childrenHtml += leafHtml('#text', path + '.#text', directText);
        }

        return '<li class="fnode" data-path="' + escapeHtml(path) + '">' +
                   '<div class="fbranch">' +
                       '<span class="fk">' + escapeHtml(label) + '</span>' +
                       '<span class="fhint">' + hint + '</span>' +
                   '</div>' +
                   '<ul class="ftree">' + childrenHtml + '</ul>' +
               '</li>';
    }

    function renderFlatDocument(doc) {
        var root = doc.documentElement;
        if (!root) return '';
        return renderFlatElement(root, root.tagName, root.tagName);
    }

    function attach(root) {
        var indent   = parseInt(root.getAttribute('data-indent'), 10) || 2;
        var flattenOn = root.getAttribute('data-flatten') === 'true';
        var input    = root.querySelector('.xmlb-input');
        var output   = root.querySelector('.xmlb-output');
        var status   = root.querySelector('.xmlb-status');
        var flatList = root.querySelector('.xmlb-flat-list');

        function render() {
            var raw = input.value;

            if (raw.trim() === '') {
                output.innerHTML = '';
                if (status) { status.textContent = ''; status.className = 'xmlb-status'; }
                if (flatList) flatList.innerHTML = '';
                return;
            }

            try {
                var doc = parseXml(raw);
                output.innerHTML = renderXmlDocument(doc, indent, { n: 1 });

                if (status) {
                    status.textContent = 'Valid XML';
                    status.className = 'xmlb-status is-ok';
                }

                if (flattenOn && flatList) {
                    flatList.innerHTML = renderFlatDocument(doc);
                }
            } catch (e) {
                if (status) {
                    status.textContent = e.message;
                    status.className = 'xmlb-status is-error';
                }
            }
        }

        input.addEventListener('input', render);
        render();

        function syncFlat(path, collapsed) {
            if (!flatList) return;
            var sel = '[data-path="' + (window.CSS && CSS.escape ? CSS.escape(path) : path.replace(/"/g, '\\"')) + '"]';
            var node = flatList.querySelector('.fnode' + sel);
            if (node) node.classList.toggle('is-collapsed', collapsed);
        }

        output.addEventListener('click', function (e) {
            var btn = e.target.closest('.xb-toggle');
            if (!btn) return;
            var block = btn.closest('.xb-block');
            if (!block) return;
            var collapsed = block.classList.toggle('is-collapsed');
            btn.textContent = collapsed ? '▸' : '▾';
            btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
            btn.setAttribute('aria-label', collapsed ? 'Expand' : 'Collapse');
            syncFlat(block.getAttribute('data-path') || '', collapsed);
        });

        root.querySelectorAll('.xmlb-foldall').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var collapse = btn.getAttribute('data-action') === 'collapse';
                output.querySelectorAll('.xb-block').forEach(function (block) {
                    block.classList.toggle('is-collapsed', collapse);
                });
                output.querySelectorAll('.xb-toggle').forEach(function (t) {
                    t.textContent = collapse ? '▸' : '▾';
                    t.setAttribute('aria-expanded', collapse ? 'false' : 'true');
                    t.setAttribute('aria-label', collapse ? 'Expand' : 'Collapse');
                });
                if (flatList) {
                    flatList.querySelectorAll('.fnode').forEach(function (n) {
                        n.classList.toggle('is-collapsed', collapse);
                    });
                }
            });
        });

        root.querySelectorAll('.xmlb-expand').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var target = btn.closest('.xmlb-pane, .xmlb-flat');
                if (!target) return;
                var expanded = target.classList.toggle('is-expanded');
                document.body.classList.toggle('xmlb-locked', !!document.querySelector('.xmlb-pane.is-expanded, .xmlb-flat.is-expanded'));
                btn.textContent = expanded ? '✕' : '⛶';
                btn.setAttribute('aria-label', expanded ? 'Collapse' : 'Expand');
                btn.setAttribute('title', expanded ? 'Collapse' : 'Expand');
            });
        });

        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            root.querySelectorAll('.is-expanded').forEach(function (el) {
                el.classList.remove('is-expanded');
                var btn = el.querySelector('.xmlb-expand');
                if (btn) { btn.textContent = '⛶'; btn.setAttribute('aria-label', 'Expand'); btn.setAttribute('title', 'Expand'); }
            });
            document.body.classList.remove('xmlb-locked');
        });
    }

    function init() {
        document.querySelectorAll('.xmlb-wrap').forEach(attach);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
