
let products = JSON.parse(localStorage.getItem("manohisoa_products")) || [];
let editingId = null;
let selectedImage = "";

const $ = (id) => document.getElementById(id);

const form = $("productForm");
const formContainer = $("productFormContainer");
const productList = $("productList");

// Afficher une page
document.querySelectorAll(".sidebar nav a").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();

        document.querySelectorAll(".sidebar nav a").forEach(a => {
            a.classList.remove("active");
        });

        link.classList.add("active");

        document.querySelectorAll(".page").forEach(page => {
            page.hidden = true;
        });

        $(link.dataset.page).hidden = false;
    });
});

// Ouvrir le formulaire
$("showProductForm").addEventListener("click", () => {
    resetForm();
    formContainer.hidden = false;
    formContainer.scrollIntoView({ behavior: "smooth" });
});

// Fermer le formulaire
$("cancelProductForm").addEventListener("click", () => {
    formContainer.hidden = true;
    resetForm();
});

// Aperçu de la photo
$("productImage").addEventListener("change", event => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Veuillez sélectionner une image.");
        return;
    }

    // Limite de sécurité : 2 Mo
    if (file.size > 2 * 1024 * 1024) {
        alert("Image trop volumineuse. Maximum : 2 Mo.");
        event.target.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        selectedImage = reader.result;
        $("imagePreview").src = selectedImage;
        $("imagePreview").hidden = false;
    };

    reader.readAsDataURL(file);
});

// Enregistrer un produit
form.addEventListener("submit", event => {
    event.preventDefault();

    const name = $("productName").value.trim();
    const reference = $("productReference").value.trim();

    if (!name || !reference) return;

    const duplicate = products.some(product =>
        product.reference.toLowerCase() === reference.toLowerCase()
        && product.id !== editingId
    );

    if (duplicate) {
        alert("Cette référence existe déjà.");
        return;
    }

    const product = {
        id: editingId || Date.now(),
        name,
        reference,
        category: $("productCategory").value.trim(),
        purchasePrice: Number($("purchasePrice").value),
        sellingPrice: Number($("sellingPrice").value),
        quantity: Number($("productQuantity").value),
        threshold: Number($("stockThreshold").value),
        image: selectedImage
    };

    if (editingId) {
        products = products.map(item =>
            item.id === editingId ? product : item
        );
    } else {
        products.push(product);
    }

    saveProducts();
    renderProducts();
    renderCategories();
    updateDashboard();

    formContainer.hidden = true;
    resetForm();

    alert("Produit enregistré avec succès !");
});

// Sauvegarder localement
function saveProducts() {
    try {
        localStorage.setItem(
            "manohisoa_products",
            JSON.stringify(products)
        );
    } catch (error) {
        alert("Stockage insuffisant. Réduisez la taille des photos.");
        console.error(error);
    }
}

// Afficher les produits
function renderProducts() {
    const search = $("productSearch").value.toLowerCase();

    const filtered = products.filter(product =>
        product.name.toLowerCase().includes(search) ||
        product.reference.toLowerCase().includes(search) ||
        product.category.toLowerCase().includes(search)
    );

    if (filtered.length === 0) {
        productList.innerHTML = `
            <tr><td colspan="9">Aucun produit trouvé.</td></tr>
        `;
        return;
    }

    productList.innerHTML = filtered.map(product => `
        <tr>
            <td>
                ${product.image
                    ? `<img src="${product.image}" class="product-image" alt="">`
                    : "📦"}
            </td>
            <td>${escapeHTML(product.name)}</td>
            <td>${escapeHTML(product.reference)}</td>
            <td>${escapeHTML(product.category)}</td>
            <td>${formatPrice(product.purchasePrice)}</td>
            <td>${formatPrice(product.sellingPrice)}</td>
            <td>${product.quantity}</td>
            <td>${product.threshold}</td>
            <td>
                <button type="button" onclick="viewProductDetails(${product.id})">
                    Voir les détails
                </button>
                <button type="button" onclick="editProduct(${product.id})">
                    Modifier
                </button>
                <button type="button" onclick="deleteProduct(${product.id})">
                    Supprimer
                </button>
            </td>
        </tr>
    `).join("");
}

function viewProductDetails(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    const dialog = $("productDetailsDialog");
    const image = $("productDetailsImage");
    const imageFallback = $("productDetailsImageFallback");

    $("productDetailsName").textContent = product.name || "Produit";

    if (product.image) {
        image.src = product.image;
        image.alt = product.name
            ? "Image de " + product.name
            : "Image du produit";
        image.hidden = false;
        imageFallback.hidden = true;
    } else {
        image.removeAttribute("src");
        image.alt = "";
        image.hidden = true;
        imageFallback.hidden = false;
    }

    const details = [
        ["Catégorie", product.category || "Catégorie non renseignée"],
        ["Référence", product.reference],
        ["Prix d'achat", formatPrice(product.purchasePrice)],
        ["Prix de vente", formatPrice(product.sellingPrice)],
        ["Quantité en stock", Number(product.quantity) || 0],
        ["Seuil d'alerte", Number(product.threshold) || 0],
        ["Description", product.description || "Aucune description renseignée."],
        ["Identifiant", product.id]
    ];

    const standardFields = new Set([
        "id",
        "name",
        "reference",
        "category",
        "purchasePrice",
        "sellingPrice",
        "quantity",
        "threshold",
        "description",
        "image"
    ]);

    Object.entries(product)
        .filter(([key]) => !standardFields.has(key))
        .forEach(([key, value]) => {
            const label = key
                .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                .replace(/[_-]+/g, " ")
                .replace(/^./, character => character.toUpperCase());
            const displayValue = value === null || value === undefined
                ? "—"
                : typeof value === "object"
                    ? JSON.stringify(value)
                    : value;

            details.push([label, displayValue]);
        });

    $("productDetailsFields").innerHTML = details.map(([label, value]) => `
        <div>
            <dt>${escapeHTML(label)}</dt>
            <dd>${escapeHTML(value === "" ? "—" : value)}</dd>
        </div>
    `).join("");

    dialog.showModal();
}

$("closeProductDetails").addEventListener("click", () => {
    $("productDetailsDialog").close();
});

document.addEventListener("keydown", event => {
    const dialog = $("productDetailsDialog");

    if (event.key === "Escape" && dialog.open) {
        event.preventDefault();
        dialog.close();
    }
});

// Échapper les textes saisis
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// Formater les prix

function formatPrice(value) {
    return new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 0,
        useGrouping: true
    }).format(Number(value) || 0)
        .replace(/[\u202f\u00a0 ]/g, ".") + " Ar";
}


// Modifier un produit
function editProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    editingId = id;
    selectedImage = product.image || "";

    $("formTitle").textContent = "Modifier le produit";
    $("productName").value = product.name;
    $("productReference").value = product.reference;
    $("productCategory").value = product.category;
    $("purchasePrice").value = product.purchasePrice;
    $("sellingPrice").value = product.sellingPrice;
    $("productQuantity").value = product.quantity;
    $("stockThreshold").value = product.threshold;

    $("imagePreview").src = selectedImage;
    $("imagePreview").hidden = !selectedImage;

    $("productImage").value = "";

    formContainer.hidden = false;
    formContainer.scrollIntoView({ behavior: "smooth" });
}

// Supprimer un produit
function deleteProduct(id) {
    if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) return;

    products = products.filter(item => item.id !== id);

    saveProducts();
    renderProducts();
    renderCategories();
    updateDashboard();
}

// Réinitialiser le formulaire
function resetForm() {
    form.reset();
    editingId = null;
    selectedImage = "";
    $("formTitle").textContent = "Nouveau produit";
    $("imagePreview").src = "";
    $("imagePreview").hidden = true;
}

// Recherche
$("productSearch").addEventListener("input", renderProducts);

// Actualiser les statistiques
function updateDashboard() {
    $("totalProducts").textContent = products.length;

    $("totalStock").textContent = products.reduce(
        (total, product) => total + product.quantity, 0
    );

    $("stockAlerts").textContent = products.filter(
        product => product.quantity <= product.threshold
    ).length;

    renderDashboardCharts();
}

function renderDashboardCharts() {
    renderRevenueChart();
    renderStockCategoryChart();
    renderStockMovementChart();
}

function formatChartDate(dateKey, options) {
    const date = new Date(dateKey + "T00:00:00");
    return Number.isNaN(date.getTime())
        ? dateKey
        : date.toLocaleDateString("fr-FR", options);
}

function renderRevenueChart() {
    const chart = $("revenueChart");
    const period = $("revenueChartPeriod");
    const legend = $("revenueChartLegend");
    const dailySales = new Map();
    const datedSales = Array.isArray(sales) ? sales : [];

    datedSales.forEach(sale => {
        const date = String(sale.date || "").slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

        const daily = dailySales.get(date) || { revenue: 0, profit: 0 };
        const revenue = Number(sale.revenue);
        const profit = Number(sale.profit);
        daily.revenue += Number.isFinite(revenue) ? revenue : 0;
        daily.profit += Number.isFinite(profit) ? profit : 0;
        dailySales.set(date, daily);
    });

    const dates = Array.from(dailySales.keys()).sort().slice(-7);
    const data = dates.map(date => ({ date, ...dailySales.get(date) }));
    const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
    const totalProfit = data.reduce((sum, item) => sum + item.profit, 0);

    period.textContent = data.length
        ? `Du ${formatChartDate(data[0].date)} au ${
            formatChartDate(data[data.length - 1].date)
        } · ${data.length} date${data.length > 1 ? "s" : ""} de vente`
        : "Aucune vente datée enregistrée";

    legend.innerHTML = `
        <span><i class="chart-legend-revenue"></i>
            Chiffre d'affaires : ${formatPrice(totalRevenue)}</span>
        <span><i class="chart-legend-profit"></i>
            Bénéfice : ${formatPrice(totalProfit)}</span>
    `;

    if (data.length === 0) {
        chart.innerHTML = `
            <p class="chart-empty">Aucune vente datée à représenter.</p>
        `;
        return;
    }

    const width = 500;
    const height = 320;
    const left = 76;
    const right = 16;
    const top = 18;
    const bottom = 44;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const values = data.flatMap(item => [item.revenue, item.profit]);
    const minValue = Math.min(0, ...values);
    const maxValue = Math.max(0, ...values);
    const valueRange = maxValue - minValue || 1;
    const xAt = index => data.length === 1
        ? left + plotWidth / 2
        : left + index * plotWidth / (data.length - 1);
    const yAt = value => top + (maxValue - value) / valueRange * plotHeight;

    const grid = Array.from({ length: 4 }, (_, index) => {
        const value = maxValue - valueRange * index / 3;
        const y = yAt(value);
        return `
            <line class="revenue-grid-line" x1="${left}" y1="${y}"
                x2="${width - right}" y2="${y}"></line>
            <text class="revenue-axis-label" x="${left - 10}" y="${y + 4}"
                text-anchor="end">${escapeHTML(formatPrice(value))}</text>
        `;
    }).join("");

    const revenuePoints = data.map((item, index) =>
        `${xAt(index)},${yAt(item.revenue)}`
    ).join(" ");
    const profitPoints = data.map((item, index) =>
        `${xAt(index)},${yAt(item.profit)}`
    ).join(" ");

    const pointMarkup = data.map((item, index) => {
        const label = formatChartDate(item.date, {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
        const x = xAt(index);
        return `
            <circle class="revenue-point" cx="${x}"
                cy="${yAt(item.revenue)}" r="4">
                <title>${label} · Chiffre d'affaires : ${
                    formatPrice(item.revenue)
                }</title>
            </circle>
            <circle class="profit-point" cx="${x}"
                cy="${yAt(item.profit)}" r="4">
                <title>${label} · Bénéfice : ${formatPrice(item.profit)}</title>
            </circle>
            <text class="revenue-date-label" x="${x}" y="${height - 12}"
                text-anchor="middle">${formatChartDate(item.date, {
                    day: "2-digit",
                    month: "2-digit"
                })}</text>
        `;
    }).join("");

    chart.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" role="img"
             aria-label="Chiffre d'affaires et bénéfices par date">
            ${grid}
            <polyline class="revenue-line" points="${revenuePoints}"></polyline>
            <polyline class="profit-line" points="${profitPoints}"></polyline>
            ${pointMarkup}
        </svg>
    `;
}

function renderStockCategoryChart() {
    const chart = $("stockCategoryChart");
    const categoryMap = new Map();

    products.forEach(product => {
        const name = String(product.category || "").trim() || "Sans catégorie";
        const key = name.toLocaleLowerCase("fr");
        const category = categoryMap.get(key) || {
            name,
            quantity: 0,
            productCount: 0,
            purchaseValue: 0
        };
        const quantity = Number(product.quantity);
        const purchasePrice = Number(product.purchasePrice);

        category.quantity += Number.isFinite(quantity) ? quantity : 0;
        category.purchaseValue += (
            (Number.isFinite(quantity) ? quantity : 0) *
            (Number.isFinite(purchasePrice) ? purchasePrice : 0)
        );
        category.productCount += 1;
        categoryMap.set(key, category);
    });

    const categories = Array.from(categoryMap.values())
        .sort((first, second) => second.quantity - first.quantity);

    if (categories.length === 0) {
        chart.innerHTML = `
            <p class="chart-empty">Aucun produit enregistré.</p>
        `;
        return;
    }

    const maxQuantity = Math.max(1, ...categories.map(item => item.quantity));
    chart.innerHTML = categories.map(category => {
        const width = category.quantity / maxQuantity * 100;
        return `
            <div class="dashboard-bar-row">
                <div class="dashboard-bar-heading">
                    <strong>${escapeHTML(category.name)}</strong>
                    <span>${category.quantity} unité${
                        category.quantity === 1 ? "" : "s"
                    } · ${category.productCount} produit${
                        category.productCount === 1 ? "" : "s"
                    }</span>
                </div>
                <div class="dashboard-bar-track"
                     role="img"
                     aria-label="${escapeHTML(category.name)} : ${
                        category.quantity
                    } unités">
                    <span class="stock-bar-fill"
                          style="width: ${width}%"></span>
                </div>
                <small>Valeur au prix d'achat actuel :
                    ${formatPrice(category.purchaseValue)}</small>
            </div>
        `;
    }).join("");
}

function renderStockMovementChart() {
    const chart = $("stockMovementChart");
    const period = $("stockMovementPeriod");
    const movementTotals = new Map();
    const datedMovements = (Array.isArray(movements) ? movements : [])
        .filter(item => item && item.type);

    datedMovements.forEach(item => {
        const type = String(item.type);
        const current = movementTotals.get(type) || 0;
        const quantity = Number(item.quantity);
        movementTotals.set(
            type,
            current + (Number.isFinite(quantity) ? quantity : 0)
        );
    });

    const validDates = datedMovements
        .map(item => String(item.date || "").slice(0, 10))
        .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
        .sort();

    period.textContent = validDates.length
        ? `Du ${formatChartDate(validDates[0])} au ${
            formatChartDate(validDates[validDates.length - 1])
        }`
        : "Depuis le premier mouvement enregistré";

    if (movementTotals.size === 0) {
        chart.innerHTML = `
            <p class="chart-empty">Aucun mouvement de stock enregistré.</p>
        `;
        return;
    }

    const styles = {
        "Entrée": "movement-entry",
        "Vente": "movement-sale",
        "Sortie": "movement-exit"
    };
    const labels = {
        "Entrée": "Entrées de stock / approvisionnements",
        "Vente": "Ventes",
        "Sortie": "Sorties de stock"
    };
    const entries = Array.from(movementTotals.entries())
        .sort((first, second) => first[0].localeCompare(second[0], "fr"));
    const maxQuantity = Math.max(1, ...entries.map(([, quantity]) => quantity));

    chart.innerHTML = entries.map(([type, quantity]) => {
        const width = quantity / maxQuantity * 100;
        const style = styles[type] || "movement-other";
        const label = labels[type] || type;
        return `
            <div class="dashboard-bar-row">
                <div class="dashboard-bar-heading">
                    <strong>${escapeHTML(label)}</strong>
                    <span>${quantity} unité${quantity === 1 ? "" : "s"}</span>
                </div>
                <div class="dashboard-bar-track"
                     role="img"
                     aria-label="${escapeHTML(label)} : ${quantity} unités">
                    <span class="${style}" style="width: ${width}%"></span>
                </div>
            </div>
        `;
    }).join("");
}

function renderCategories() {
    const categoryList = $("categoryList");
    const categoryCount = $("categoryCount");
    if (!categoryList || !categoryCount) return;

    const categories = new Map();

    products.forEach(product => {
        const name = String(product.category || "").trim();
        if (!name) return;

        const key = name.toLocaleLowerCase("fr");
        const category = categories.get(key) || { name, count: 0 };
        category.count += 1;
        categories.set(key, category);
    });

    const sortedCategories = Array.from(categories.values())
        .sort((first, second) => first.name.localeCompare(second.name, "fr"));

    categoryCount.textContent = sortedCategories.length;

    if (sortedCategories.length === 0) {
        categoryList.innerHTML = `
            <tr>
                <td colspan="2">Aucune catégorie enregistrée.</td>
            </tr>
        `;
        return;
    }

    categoryList.innerHTML = sortedCategories.map(category => `
        <tr>
            <td>${escapeHTML(category.name)}</td>
            <td>${category.count}</td>
        </tr>
    `).join("");
}

// Initialisation
renderProducts();
renderCategories();


// HISTORIQUE DES MOUVEMENTS
let movements = JSON.parse(
    localStorage.getItem("manohisoa_movements") || "[]"
);

let sales = JSON.parse(
    localStorage.getItem("manohisoa_sales") || "[]"
);

updateDashboard();

const historyPageSize = 10;
let historyCurrentPage = 1;
let renderedMovementCount = Array.isArray(movements) ? movements.length : 0;

// Enregistrer les mouvements
function saveMovements() {
    localStorage.setItem("manohisoa_movements", JSON.stringify(movements));
    localStorage.setItem("manohisoa_sales", JSON.stringify(sales));
}

// Remplir les listes de produits
function updateProductSelects() {
    ["entryProduct", "outputProduct", "saleProduct"].forEach(id => {
        const select = $(id);
        const previousValue = select.value;

        select.innerHTML = '<option value="">Choisir un produit</option>';

        products.forEach(product => {
            const option = document.createElement("option");
            option.value = product.id;
            option.textContent =
                `${product.name} (Stock : ${product.quantity})`;
            select.appendChild(option);
        });

        select.value = previousValue;
    });
}

// Enregistrer une entrée de stock
$("entryForm").addEventListener("submit", event => {
    event.preventDefault();

    const id = Number($("entryProduct").value);
    const quantity = Number($("entryQuantity").value);
    const reason = $("entryReason").value.trim();

    const product = products.find(item => item.id === id);

    if (!product || !Number.isSafeInteger(quantity) || quantity <= 0) {
        alert("Informations invalides.");
        return;
    }

    if (!Number.isSafeInteger(product.quantity + quantity)) {
        alert("Quantité trop élevée.");
        return;
    }

    product.quantity += quantity;

    movements.push({
        date: new Date().toISOString(),
        type: "Entrée",
        product: product.name,
        quantity,
        reason,
        profit: 0
    });

    saveProducts();
    saveMovements();
    renderProducts();
    updateDashboard();
    updateProductSelects();
    renderHistory();

    event.target.reset();
    alert("Entrée enregistrée !");
});

// Enregistrer une sortie de stock
$("outputForm").addEventListener("submit", event => {
    event.preventDefault();

    const id = Number($("outputProduct").value);
    const quantity = Number($("outputQuantity").value);
    const reason = $("outputReason").value.trim();

    const product = products.find(item => item.id === id);

    if (!product || !Number.isSafeInteger(quantity) || quantity <= 0) {
        alert("Informations invalides.");
        return;
    }

    if (quantity > product.quantity) {
        alert("Stock insuffisant !");
        return;
    }

    product.quantity -= quantity;

    movements.push({
        date: new Date().toISOString(),
        type: "Sortie",
        product: product.name,
        quantity,
        reason,
        profit: 0
    });

    saveProducts();
    saveMovements();
    renderProducts();
    updateDashboard();
    updateProductSelects();
    renderHistory();

    event.target.reset();
    alert("Sortie enregistrée !");
});



// Enregistrer une vente multi-produits et créer une facture
$("saleForm").addEventListener("submit", event => {
    event.preventDefault();

    const clientName = $("saleClientName").value.trim();
    const clientPhone = $("saleClientPhone").value.trim();

    // Vérifier le panier
    if (!Array.isArray(cart) || cart.length === 0) {
        alert("Votre panier est vide. Ajoutez au moins un produit.");
        return;
    }

    // Vérifier tous les produits et les stocks avant validation
    const invoiceItems = [];

    for (const item of cart) {
        const product = products.find(
            product => product.id === item.id
        );

        if (!product) {
            alert("Un produit du panier n'existe plus.");
            return;
        }

        if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            item.quantity > product.quantity
        ) {
            alert("Stock insuffisant pour : " + product.name);
            return;
        }

        invoiceItems.push({
            id: product.id,
            product: product.name,
            quantity: item.quantity,
            unitPrice: Number(product.sellingPrice),
            purchasePrice: Number(product.purchasePrice),
            subtotal: Number(product.sellingPrice) * item.quantity,
            profit: (
                Number(product.sellingPrice) -
                Number(product.purchasePrice)
            ) * item.quantity
        });
    }

    // Calculer les totaux de la facture
    const revenue = invoiceItems.reduce(
        (total, item) => total + item.subtotal, 0
    );

    const profit = invoiceItems.reduce(
        (total, item) => total + item.profit, 0
    );

    const totalQuantity = invoiceItems.reduce(
        (total, item) => total + item.quantity, 0
    );

    // Générer un numéro de facture unique
    let invoiceNumber = Number(
        localStorage.getItem("manohisoa_invoice_counter") || 0
    );

    invoiceNumber++;

    const invoiceId = "FAC-" +
        String(invoiceNumber).padStart(4, "0");

    const saleDate = new Date().toISOString();

    // Créer une seule facture avec tous les produits
    const newSale = {
        invoiceId,
        date: saleDate,
        clientName: clientName || "Client de passage",
        clientPhone: clientPhone || "",
        items: invoiceItems,
        product: invoiceItems.map(item => item.product).join(", "),
        quantity: totalQuantity,
        revenue,
        profit
    };

    // Diminuer le stock de chaque produit
    invoiceItems.forEach(item => {
        const product = products.find(
            product => product.id === item.id
        );

        product.quantity -= item.quantity;

        // Enregistrer chaque mouvement
        movements.push({
            date: saleDate,
            type: "Vente",
            product: product.name,
            quantity: item.quantity,
            reason: "Vente - " + invoiceId,
            profit: item.profit
        });
    });

    // Enregistrer la facture et son numéro
    sales.push(newSale);

    localStorage.setItem(
        "manohisoa_sales",
        JSON.stringify(sales)
    );

    localStorage.setItem(
        "manohisoa_invoice_counter",
        String(invoiceNumber)
    );

    // Mettre à jour les données
    saveProducts();
    saveMovements();

    renderProducts();
    updateDashboard();
    updateProductSelects();
    salesCurrentPage = 1;
    updateSales();
    renderHistory();

    // Vider le panier
    cart = [];
    renderCart();

    event.target.reset();

    alert(
        "Vente enregistrée avec succès !\n\n" +
        "Facture : " + invoiceId +
        "\nClient : " + (clientName || "Client de passage") +
        "\nNombre de produits : " + invoiceItems.length +
        "\nQuantité totale : " + totalQuantity +
        "\nChiffre d'affaires : " + formatPrice(revenue) +
        "\nBénéfice : " + formatPrice(profit)
    );
});



const salesPageSize = 4;
let salesCurrentPage = 1;

function renderSalesList() {
    const salesList = $("salesList");
    const pagination = $("salesPagination");

    if (!salesList || !pagination) return;

    const orderedSales = sales.slice().reverse();

    if (orderedSales.length === 0) {
        salesCurrentPage = 1;
        salesList.innerHTML = `
            <tr>
                <td colspan="7">Aucune vente enregistrée.</td>
            </tr>
        `;
        pagination.hidden = true;
        pagination.innerHTML = "";
        return;
    }

    const totalPages = Math.ceil(orderedSales.length / salesPageSize);
    salesCurrentPage = Math.min(salesCurrentPage, totalPages);
    const start = (salesCurrentPage - 1) * salesPageSize;
    const visibleSales = orderedSales.slice(start, start + salesPageSize);

    salesList.innerHTML = visibleSales.map(sale => `
        <tr>
            <td>${escapeHTML(sale.invoiceId || "Ancienne vente")}</td>
            <td>${sale.date ? new Date(sale.date).toLocaleDateString("fr-FR") : ""}</td>
            <td>${escapeHTML(sale.product || "")}</td>
            <td>${escapeHTML(sale.clientName || "Client de passage")}</td>
            <td>${Number(sale.quantity) || 0}</td>
            <td>${formatPrice(sale.revenue)}</td>
            <td>
                ${sale.invoiceId ? `
                    <button type="button"
                        onclick="downloadInvoice('${escapeHTML(sale.invoiceId)}')">
                        Facture PDF
                    </button>
                ` : "Non disponible"}
            </td>
        </tr>
    `).join("");

    pagination.hidden = totalPages <= 1;

    if (pagination.hidden) {
        pagination.innerHTML = "";
        return;
    }

    const pageButtons = Array.from({ length: totalPages }, (_, index) => {
        const page = index + 1;
        return `
            <button type="button" data-page="${page}"
                aria-label="Page ${page}"
                ${page === salesCurrentPage ? 'aria-current="page"' : ""}>
                ${page}
            </button>
        `;
    }).join("");

    pagination.innerHTML = `
        <button type="button" data-page="${salesCurrentPage - 1}"
            aria-label="Page précédente"
            ${salesCurrentPage === 1 ? "disabled" : ""}>
            &lsaquo;
        </button>
        ${pageButtons}
        <button type="button" data-page="${salesCurrentPage + 1}"
            aria-label="Page suivante"
            ${salesCurrentPage === totalPages ? "disabled" : ""}>
            &rsaquo;
        </button>
    `;
}

$("salesPagination").addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest("button[data-page]");
    if (!button || button.disabled) return;

    salesCurrentPage = Number(button.dataset.page);
    renderSalesList();
});

// Calculer les totaux et afficher l'historique des ventes
function updateSales() {
    const revenue = sales.reduce(
        (total, sale) => total + Number(sale.revenue || 0), 0
    );

    const profit = sales.reduce(
        (total, sale) => total + Number(sale.profit || 0), 0
    );

    $("totalRevenue").textContent = formatPrice(revenue);
    $("totalProfit").textContent = formatPrice(profit);

    renderSalesList();
}


// Initialiser les nouvelles fonctionnalités
updateProductSelects();
updateSales();
renderHistory();


// ==========================================
// RAPPORTS ET EXPORTATION PDF
// ==========================================

function getReportSales() {
    const sales = JSON.parse(localStorage.getItem("manohisoa_sales")) || [];

    const startDate = document.getElementById("reportStart").value;
    const endDate = document.getElementById("reportEnd").value;

    return sales.filter(sale => {
        const saleDate = String(sale.date || "").slice(0, 10);

        if (startDate && saleDate < startDate) return false;
        if (endDate && saleDate > endDate) return false;

        return true;
    });
}

function formatReportMoney(value) {
    return new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 0
    }).format(Number(value) || 0) + " Ar";
}

function escapeReportHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

const reportSalesPageSize = 5;
let reportSalesCurrentPage = 1;

function renderReportSalesList(sales) {
    const table = document.getElementById("reportSalesList");
    const pagination = document.getElementById("reportSalesPagination");
    const totalPages = Math.ceil(sales.length / reportSalesPageSize);

    if (sales.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="5">Aucune vente pour cette période.</td>
            </tr>
        `;
        pagination.hidden = true;
        pagination.innerHTML = "";
        return;
    }

    reportSalesCurrentPage = Math.min(reportSalesCurrentPage, totalPages);
    const start = (reportSalesCurrentPage - 1) * reportSalesPageSize;
    const visibleSales = sales.slice(start, start + reportSalesPageSize);

    table.innerHTML = visibleSales.map(sale => `
        <tr>
            <td>${escapeReportHTML(
                sale.date ? new Date(sale.date).toLocaleDateString("fr-FR") : ""
            )}</td>
            <td>${escapeReportHTML(sale.product)}</td>
            <td>${Number(sale.quantity) || 0}</td>
            <td>${formatReportMoney(sale.revenue)}</td>
            <td>${formatReportMoney(sale.profit)}</td>
        </tr>
    `).join("");

    pagination.hidden = totalPages <= 1;

    if (pagination.hidden) {
        pagination.innerHTML = "";
        return;
    }

    const pageButtons = Array.from({ length: totalPages }, (_, index) => {
        const page = index + 1;
        return `
            <button type="button" data-page="${page}"
                aria-label="Page ${page}"
                ${page === reportSalesCurrentPage ? 'aria-current="page"' : ""}>
                ${page}
            </button>
        `;
    }).join("");

    pagination.innerHTML = `
        <button type="button" data-page="${reportSalesCurrentPage - 1}"
            aria-label="Page précédente"
            ${reportSalesCurrentPage === 1 ? "disabled" : ""}>
            &lsaquo;
        </button>
        ${pageButtons}
        <button type="button" data-page="${reportSalesCurrentPage + 1}"
            aria-label="Page suivante"
            ${reportSalesCurrentPage === totalPages ? "disabled" : ""}>
            &rsaquo;
        </button>
    `;
}

// Générer et afficher le rapport
function generateReport() {
    const sales = getReportSales();

    const totalRevenue = sales.reduce(
        (total, sale) => total + Number(sale.revenue || 0), 0
    );

    const totalProfit = sales.reduce(
        (total, sale) => total + Number(sale.profit || 0), 0
    );

    document.getElementById("reportSaleCount").textContent = sales.length;
    document.getElementById("reportRevenue").textContent =
        formatReportMoney(totalRevenue);
    document.getElementById("reportProfit").textContent =
        formatReportMoney(totalProfit);

    reportSalesCurrentPage = 1;
    renderReportSalesList(sales);
}

document.getElementById("reportSalesPagination").addEventListener(
    "click",
    event => {
        if (!(event.target instanceof Element)) return;

        const button = event.target.closest("button[data-page]");
        if (!button || button.disabled) return;

        reportSalesCurrentPage = Number(button.dataset.page);
        renderReportSalesList(getReportSales());
    }
);

// Exporter le rapport en PDF
function exportReportPDF() {
    const sales = getReportSales();

    if (sales.length === 0) {
        alert("Aucune vente à exporter pour cette période.");
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("La bibliothèque PDF n'est pas chargée.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const startDate = document.getElementById("reportStart").value || "Début";
    const endDate = document.getElementById("reportEnd").value || "Aujourd'hui";

    const totalRevenue = sales.reduce(
        (total, sale) => total + Number(sale.revenue || 0), 0
    );

    const totalProfit = sales.reduce(
        (total, sale) => total + Number(sale.profit || 0), 0
    );

    doc.setFontSize(18);
    doc.text("MANOHISOA STOCK", 14, 20);

    doc.setFontSize(12);
    doc.text("Rapport des ventes", 14, 30);

    doc.setFontSize(10);
    doc.text(`Période : ${startDate} au ${endDate}`, 14, 39);
    doc.text(`Nombre de ventes : ${sales.length}`, 14, 48);
    doc.text(`Chiffre d'affaires : ${formatReportMoney(totalRevenue)}`, 14, 57);
    doc.text(`Bénéfice total : ${formatReportMoney(totalProfit)}`, 14, 66);

    doc.autoTable({
        startY: 76,
        head: [[
            "Date",
            "Produit",
            "Quantité",
            "Chiffre d'affaires",
            "Bénéfice"
        ]],
        body: sales.map(sale => [
            sale.date ? new Date(sale.date).toLocaleDateString("fr-FR") : "",
            sale.product || "",
            Number(sale.quantity) || 0,
            formatReportMoney(sale.revenue),
            formatReportMoney(sale.profit)
        ]),
        theme: "grid",
        styles: {
            fontSize: 8,
            cellPadding: 3
        },
        headStyles: {
            fillColor: [25, 90, 65]
        }
    });

    doc.save("rapport_ventes.pdf");
}

// Imprimer le rapport
function printSalesReport() {
    generateReport();
    window.print();
}

// Événements des boutons
document.getElementById("generateReport").addEventListener(
    "click", generateReport
);

document.getElementById("exportPDF").addEventListener(
    "click", exportReportPDF
);

document.getElementById("printReport").addEventListener(
    "click", printSalesReport
);

// Afficher les données au chargement
generateReport();


// ==========================================
// PANIER MULTI-PRODUITS
// ==========================================

let cart = [];

// Afficher le panier
function renderCart() {
    const cartList = $("cartList");

    if (cart.length === 0) {
        cartList.innerHTML = `
            <tr>
                <td colspan="5">Votre panier est vide.</td>
            </tr>
        `;
        $("cartTotal").textContent = "Total : 0 Ar";
        return;
    }

    let total = 0;

    cartList.innerHTML = cart.map((item, index) => {
        const subtotal = item.unitPrice * item.quantity;
        total += subtotal;

        return `
            <tr>
                <td>${escapeHTML(item.name)}</td>
                <td>${formatPrice(item.unitPrice)}</td>
                <td>
                    <input
                        type="number"
                        min="1"
                        max="${item.stock}"
                        value="${item.quantity}"
                        onchange="changeCartQuantity(${index}, this.value)"
                    >
                </td>
                <td>${formatPrice(subtotal)}</td>
                <td>
                    <button type="button"
                        onclick="removeFromCart(${index})">
                        Supprimer
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    $("cartTotal").textContent = "Total : " + formatPrice(total);
}

// Ajouter un produit
$("addToCart").addEventListener("click", () => {
    const id = Number($("saleProduct").value);
    const quantity = Number($("saleQuantity").value);

    const product = products.find(item => item.id === id);

    if (!product || !Number.isSafeInteger(quantity) || quantity <= 0) {
        alert("Veuillez choisir un produit et une quantité valide.");
        return;
    }

    if (product.quantity <= 0) {
        alert("Ce produit est en rupture de stock.");
        return;
    }

    const existingItem = cart.find(item => item.id === id);
    const quantityInCart = existingItem ? existingItem.quantity : 0;

    if (quantity + quantityInCart > product.quantity) {
        alert("Stock insuffisant pour cette quantité.");
        return;
    }

    if (existingItem) {
        existingItem.quantity += quantity;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            unitPrice: Number(product.sellingPrice),
            purchasePrice: Number(product.purchasePrice),
            quantity: quantity,
            stock: product.quantity
        });
    }

    renderCart();
    $("saleQuantity").value = 1;
});

// Modifier la quantité
function changeCartQuantity(index, value) {
    const quantity = Number(value);
    const item = cart[index];

    if (!item) return;

    if (!Number.isSafeInteger(quantity) || quantity <= 0 ||
        quantity > item.stock) {
        alert("Quantité invalide ou stock insuffisant.");
        renderCart();
        return;
    }

    item.quantity = quantity;
    renderCart();
}

// Supprimer un produit du panier
function removeFromCart(index) {
    cart.splice(index, 1);
    renderCart();
}

// Initialiser l'affichage
renderCart();


// ==========================================
// AFFICHER L'HISTORIQUE DES MOUVEMENTS
// ==========================================

function renderHistory() {
    const historyList = $("historyList");
    const pagination = $("historyPagination");

    if (!historyList || !pagination) return;

    const movementCount = Array.isArray(movements) ? movements.length : 0;
    if (movementCount !== renderedMovementCount) {
        historyCurrentPage = 1;
        renderedMovementCount = movementCount;
    }

    if (movementCount === 0) {
        historyCurrentPage = 1;
        historyList.innerHTML = `
            <tr>
                <td colspan="6">Aucun mouvement enregistré.</td>
            </tr>
        `;
        pagination.hidden = true;
        pagination.innerHTML = "";
        return;
    }

    const orderedMovements = movements.slice().reverse();
    const totalPages = Math.ceil(movementCount / historyPageSize);
    historyCurrentPage = Math.min(historyCurrentPage, totalPages);
    const start = (historyCurrentPage - 1) * historyPageSize;
    const visibleMovements = orderedMovements.slice(
        start,
        start + historyPageSize
    );

    historyList.innerHTML = visibleMovements.map(item => `
        <tr>
            <td>${item.date ? new Date(item.date).toLocaleString("fr-FR") : ""}</td>
            <td>${escapeHTML(item.type || "")}</td>
            <td>${escapeHTML(item.product || "")}</td>
            <td>${Number(item.quantity) || 0}</td>
            <td>${escapeHTML(item.reason || "")}</td>
        </tr>
    `).join("");

    pagination.hidden = totalPages <= 1;

    if (pagination.hidden) {
        pagination.innerHTML = "";
        return;
    }

    const pageButtons = Array.from({ length: totalPages }, (_, index) => {
        const page = index + 1;
        return `
            <button type="button" data-page="${page}"
                aria-label="Page ${page}"
                ${page === historyCurrentPage ? 'aria-current="page"' : ""}>
                ${page}
            </button>
        `;
    }).join("");

    pagination.innerHTML = `
        <button type="button" data-page="${historyCurrentPage - 1}"
            aria-label="Page précédente"
            ${historyCurrentPage === 1 ? "disabled" : ""}>
            &lsaquo;
        </button>
        ${pageButtons}
        <button type="button" data-page="${historyCurrentPage + 1}"
            aria-label="Page suivante"
            ${historyCurrentPage === totalPages ? "disabled" : ""}>
            &rsaquo;
        </button>
    `;
}

$("historyPagination").addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest("button[data-page]");
    if (!button || button.disabled) return;

    historyCurrentPage = Number(button.dataset.page);
    renderHistory();
});




// ==========================================
// FACTURE PDF MANOHISOA STOCK
// ==========================================

async function downloadInvoice(invoiceId) {
    const sale = sales.find(item => item.invoiceId === invoiceId);

    if (!sale) {
        alert("Facture introuvable.");
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("La bibliothèque PDF n'est pas disponible.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Charger le logo
    try {
        const logo = new Image();
        logo.src = new URL(
            "logo.png",
            document.querySelector('script[src$="script.js"]').src
        ).href;
        await logo.decode();

        doc.addImage(logo, "PNG", 14, 10, 30, 30);
    } catch (error) {
        console.warn("Logo non chargé :", error);
    }

    // En-tête du magasin
    doc.setFontSize(19);
    doc.setTextColor(25, 90, 65);
    doc.text("MANOHISOA STOCK", 50, 20);

    doc.setFontSize(10);
    doc.setTextColor(50, 50, 50);
    doc.text("Adresse : Bealanana 408", 50, 28);
    doc.text("Téléphone : 038 15 26 345", 50, 35);

    doc.setDrawColor(25, 90, 65);
    doc.line(14, 45, 196, 45);

    // Titre et informations de facture
    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text("FACTURE DE VENTE", 14, 57);

    doc.setFontSize(10);
    doc.text("Numero : " + sale.invoiceId, 14, 67);

    const date = sale.date
        ? new Date(sale.date).toLocaleString("fr-FR")
        : "";

    doc.text("Date : " + date, 14, 74);

    // Informations client
    doc.setFontSize(12);
    doc.text("Informations du client", 14, 88);

    doc.setFontSize(10);
    doc.text(
        "Nom : " + (sale.clientName || "Client de passage"),
        14, 96
    );

    doc.text(
        "Telephone : " + (sale.clientPhone || "Non renseigne"),
        14, 103
    );

    // Compatibilité avec les anciennes ventes
    const items = Array.isArray(sale.items) ? sale.items : [{
        product: sale.product,
        quantity: sale.quantity,
        unitPrice: sale.unitPrice || (
            sale.quantity ? sale.revenue / sale.quantity : sale.revenue
        ),
        subtotal: sale.revenue
    }];

    // Tableau des produits
    doc.autoTable({
        startY: 114,
        head: [[
            "Produit",
            "Quantite",
            "Prix unitaire",
            "Total"
        ]],
        body: items.map(item => [
            item.product || "",
            Number(item.quantity) || 0,
            formatPrice(item.unitPrice),
            formatPrice(
                item.subtotal ??
                (Number(item.unitPrice) * Number(item.quantity))
            )
        ]),
        theme: "grid",
        styles: {
            fontSize: 9,
            cellPadding: 4
        },
        headStyles: {
            fillColor: [25, 90, 65]
        }
    });

    // Total
    const finalY = doc.lastAutoTable.finalY + 15;

    doc.setFontSize(13);
    doc.setTextColor(25, 90, 65);
    doc.text(
        "TOTAL A PAYER : " + formatPrice(sale.revenue),
        14,
        finalY
    );

    // Remerciement
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text("Merci pour votre achat !", 14, finalY + 20);

    // Télécharger
    doc.save(sale.invoiceId + ".pdf");
}
