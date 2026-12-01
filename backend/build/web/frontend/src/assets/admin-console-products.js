/**
 * Product manager UI for admin.html (search, add/edit form, inventory table).
 * Depends on globals from script.js: products, persistCatalogFromManager, categories, etc.
 */
(function () {
    var MAX_FILE = 950000;
    var pendingImageDataUrl = null;
    var inited = false;

    function esc(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function fillCategorySelect() {
        var sel = document.getElementById('pmCategory');
        if (!sel) return;
        var base = (window.AURA_DEFAULT_CATEGORIES && window.AURA_DEFAULT_CATEGORIES.length)
            ? window.AURA_DEFAULT_CATEGORIES.slice()
            : ['Rings', 'Necklaces'];
        if (typeof categories !== 'undefined') {
            categories.forEach(function (c) {
                if (base.indexOf(c) === -1) base.push(c);
            });
        }
        base.sort();
        var cur = sel.value;
        sel.innerHTML = '<option value="">Select category</option>';
        base.forEach(function (c) {
            var o = document.createElement('option');
            o.value = c;
            o.textContent = c;
            sel.appendChild(o);
        });
        if (cur) sel.value = cur;
    }

    function nextProductId() {
        if (!products.length) return 1;
        return Math.max.apply(
            null,
            products.map(function (p) {
                return Number(p.id) || 0;
            })
        ) + 1;
    }

    function clearForm() {
        var msg = document.getElementById('pmFormMsg');
        document.getElementById('pmEditId').value = '';
        document.getElementById('pmId').value = '';
        document.getElementById('pmName').value = '';
        document.getElementById('pmPrice').value = '';
        document.getElementById('pmCategory').value = '';
        document.getElementById('pmDetails').value = '';
        var fi = document.getElementById('pmImage');
        if (fi) fi.value = '';
        pendingImageDataUrl = null;
        if (msg) {
            msg.textContent = '';
            msg.className = 'pm-msg';
        }
    }

    function setFormMsg(text, ok) {
        var msg = document.getElementById('pmFormMsg');
        if (!msg) return;
        msg.textContent = text || '';
        msg.className = 'pm-msg' + (ok ? ' ok' : text ? ' err' : '');
    }

    function renderProductTable(filter) {
        var tb = document.getElementById('pmTableBody');
        if (!tb || typeof products === 'undefined') return;
        var fallback = (window.AURA_DEFAULT_PRODUCT_IMG || '').replace(/'/g, "\\'");
        var q = (filter || '').toLowerCase().trim();
        var rows = products.filter(function (p) {
            if (!q) return true;
            return (p.name + ' ' + p.category + ' ' + p.details + ' ' + p.price).toLowerCase().indexOf(q) !== -1;
        });
        if (!rows.length) {
            tb.innerHTML =
                '<tr class="pm-empty"><td colspan="6">No products match your search.</td></tr>';
            return;
        }
        tb.innerHTML = rows
            .map(function (p, i) {
                var src = p.img || '';
                return (
                    '<tr data-id="' +
                    p.id +
                    '">' +
                    '<td>' +
                    (i + 1) +
                    '</td>' +
                    '<td><img class="pm-thumb" src="' +
                    esc(src) +
                    '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'' +
                    fallback +
                    '\'"></td>' +
                    '<td>' +
                    esc(p.name) +
                    '</td>' +
                    '<td>₹' +
                    Number(p.price).toLocaleString() +
                    '</td>' +
                    '<td>' +
                    esc(p.category) +
                    '</td>' +
                    '<td class="pm-actions">' +
                    '<button type="button" class="pm-btn-edit" data-pm-edit="' +
                    p.id +
                    '">Edit</button>' +
                    '<button type="button" class="pm-btn-del" data-pm-del="' +
                    p.id +
                    '">Delete</button>' +
                    '</td></tr>'
                );
            })
            .join('');

        tb.querySelectorAll('[data-pm-edit]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                loadEdit(Number(btn.getAttribute('data-pm-edit')));
            });
        });
        tb.querySelectorAll('[data-pm-del]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                removeProduct(Number(btn.getAttribute('data-pm-del')));
            });
        });
    }

    function loadEdit(id) {
        var p = products.find(function (x) {
            return x.id === id;
        });
        if (!p) return;
        document.getElementById('pmEditId').value = String(id);
        document.getElementById('pmId').value = String(p.id);
        document.getElementById('pmName').value = p.name;
        document.getElementById('pmPrice').value = p.price;
        document.getElementById('pmCategory').value = p.category;
        document.getElementById('pmDetails').value = p.details || '';
        var fi = document.getElementById('pmImage');
        if (fi) fi.value = '';
        pendingImageDataUrl = null;
        setFormMsg('Editing #' + id + '. Pick a new image to replace, or save to keep the current photo.', true);
        document.getElementById('pmName').focus();
        try {
            window.scrollTo({ top: document.getElementById('pmSection').offsetTop - 80, behavior: 'smooth' });
        } catch (e) {
            /* ignore */
        }
    }

    async function removeProduct(id) {
        if (!confirm('Remove this product from the catalog?')) return;
        if (!window.__auraBackendProductsLoaded) {
            setFormMsg('Backend unavailable. Cannot delete product.', false);
            return;
        }
        if (id > 0) {
            var backendDeleted = await deleteProductFromBackend(id);
            if (!backendDeleted) {
                setFormMsg('Unable to delete product from backend.', false);
                return;
            }
        }
        var idx = products.findIndex(function (p) {
            return p.id === id;
        });
        if (idx === -1) return;
        products.splice(idx, 1);
        if (window.__auraFeaturedIds) {
            window.__auraFeaturedIds = window.__auraFeaturedIds.filter(function (x) {
                return x !== id;
            });
        }
        persistCatalogFromManager();
        fillCategorySelect();
        renderProductTable(document.getElementById('pmSearch') && document.getElementById('pmSearch').value);
        setFormMsg('Product removed.', true);
        if (typeof window.__adminSyncCatalogJson === 'function') window.__adminSyncCatalogJson();
        if (typeof window.__adminRefreshStats === 'function') window.__adminRefreshStats();
    }

    function readImageFile(file, cb) {
        if (!file) {
            cb(null);
            return;
        }
        if (file.size > MAX_FILE) {
            cb(new Error('Image is too large. Use a file under about 900 KB.'));
            return;
        }
        var r = new FileReader();
        r.onload = function () {
            cb(null, r.result);
        };
        r.onerror = function () {
            cb(new Error('Could not read the file.'));
        };
        r.readAsDataURL(file);
    }

    function init() {
        if (inited) return;
        if (!document.getElementById('pmSection')) return;
        inited = true;

        fillCategorySelect();
        renderProductTable('');

        var search = document.getElementById('pmSearch');
        if (search) {
            search.addEventListener('input', function () {
                renderProductTable(this.value);
            });
        }

        var imgInput = document.getElementById('pmImage');
        if (imgInput) {
            imgInput.addEventListener('change', function () {
                var f = this.files && this.files[0];
                pendingImageDataUrl = null;
                if (!f) return;
                readImageFile(f, function (err, dataUrl) {
                    if (err) {
                        setFormMsg(err.message, false);
                        imgInput.value = '';
                        return;
                    }
                    pendingImageDataUrl = dataUrl;
                    setFormMsg('Image ready. Click Save product.', true);
                });
            });
        }

        document.getElementById('pmClearBtn').addEventListener('click', clearForm);

        document.getElementById('pmForm').addEventListener('submit', async function (e) {
            e.preventDefault();
            var name = document.getElementById('pmName').value.trim();
            var price = Number(document.getElementById('pmPrice').value);
            var category = document.getElementById('pmCategory').value;
            var details = document.getElementById('pmDetails').value.trim();
            var customId = document.getElementById('pmId').value.trim();
            var editId = document.getElementById('pmEditId').value.trim();
            if (!editId) customId = '';

            if (!name || !category || !Number.isFinite(price) || price < 0) {
                setFormMsg('Please enter name, price, and category.', false);
                return;
            }

            if (customId && (!/^[0-9]+$/.test(customId) || Number(customId) <= 0)) {
                setFormMsg('Product ID must be a positive number.', false);
                return;
            }

            if (customId) {
                var newId = Number(customId);
                var existing = products.find(function (p) {
                    return p.id === newId;
                });
                if (existing && (!editId || Number(editId) !== newId)) {
                    setFormMsg('Product ID already exists. Choose a different ID.', false);
                    return;
                }
            }

            async function saveProduct(imgSrc) {
                if (!window.__auraBackendProductsLoaded) {
                    setFormMsg('Backend unavailable at ' + PRODUCT_API_URL + '. Start the backend and try again.', false);
                    return false;
                }

                var product = {
                    id: customId ? Number(customId) : (editId ? Number(editId) : undefined),
                    previousId: editId ? Number(editId) : undefined,
                    name: name,
                    price: price,
                    category: category,
                    details: details,
                    img: imgSrc
                };

                var saved = await saveProductToBackend(product);
                if (!saved || !saved.success) {
                    var reason = saved && saved.message ? ': ' + saved.message : '';
                    setFormMsg('Unable to save product to backend' + reason, false);
                    return false;
                }
                if (saved.id) {
                    product.id = saved.id;
                }

                if (editId) {
                    var id = Number(editId);
                    var existingIndex = products.findIndex(function (p) {
                        return p.id === id;
                    });
                    if (existingIndex !== -1) {
                        products.splice(existingIndex, 1);
                    }
                }
                var savedId = product.id || nextProductId();
                products.push({
                    id: savedId,
                    name: product.name,
                    price: product.price,
                    category: product.category,
                    details: product.details,
                    img: product.img
                });

                persistCatalogFromManager();
                fillCategorySelect();
                clearForm();
                renderProductTable(search ? search.value : '');
                setFormMsg('Saved to backend and catalog.', true);
                if (typeof window.__adminSyncCatalogJson === 'function') window.__adminSyncCatalogJson();
                if (typeof window.__adminRefreshStats === 'function') window.__adminRefreshStats();
                return true;
            }

            if (pendingImageDataUrl) {
                var result = await saveProduct(pendingImageDataUrl);
                pendingImageDataUrl = null;
                if (imgInput) imgInput.value = '';
                return result;
            }

            if (editId) {
                var id = Number(editId);
                var ex = products.find(function (p) {
                    return p.id === id;
                });
                await saveProduct(ex ? ex.img : window.AURA_DEFAULT_PRODUCT_IMG || '');
            } else {
                setFormMsg('Choose an image file for new products.', false);
            }
        });
    }

    function refresh() {
        fillCategorySelect();
        var s = document.getElementById('pmSearch');
        renderProductTable(s ? s.value : '');
    }

    window.AdminProductConsole = { init: init, refresh: refresh };
})();