// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', function () {
    // Set today's date as default
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('invoiceDate').value = today;
    document.getElementById('serviceDate').value = today;

    // Add initial line items
    addLineItem('Lieferung von Fliesen entsorgen', 1, 'Pschl', 72.38);
    addLineItem('Entsorgung Nachweis', 1, 'Pschl', 23.21);

    // Set up event listeners for automatic calculation
    document.getElementById('taxRate').addEventListener('input', calculateTotals);
    document.getElementById('smallBusiness').addEventListener('change', function () {
        if (this.checked) {
            document.getElementById('taxRate').value = 0;
            calculateTotals();
        }
    });
});

let lineItemCounter = 0;

// Add a new line item to the invoice
function addLineItem(description = '', quantity = 1, unit = 'Stk', price = 0) {
    lineItemCounter++;
    const tbody = document.getElementById('lineItemsBody');
    const row = tbody.insertRow();
    row.setAttribute('data-item-id', lineItemCounter);

    row.innerHTML = `
        <td class="pos-cell">${lineItemCounter}</td>
        <td><input type="text" class="item-description" value="${description}" placeholder="Beschreibung"></td>
        <td><input type="number" class="item-quantity" value="${quantity}" min="0" step="0.01"></td>
        <td><input type="text" class="item-unit" value="${unit}" placeholder="Einheit"></td>
        <td><input type="number" class="item-price" value="${price}" min="0" step="0.01" placeholder="0.00"></td>
        <td><input type="number" class="item-total" value="${(quantity * price).toFixed(2)}" readonly></td>
        <td><button type="button" class="btn btn-remove" onclick="removeLineItem(${lineItemCounter})">✕</button></td>
    `;

    // Add event listeners for automatic calculation
    const quantityInput = row.querySelector('.item-quantity');
    const priceInput = row.querySelector('.item-price');
    const totalInput = row.querySelector('.item-total');

    function updateRowTotal() {
        const qty = parseFloat(quantityInput.value) || 0;
        const price = parseFloat(priceInput.value) || 0;
        totalInput.value = (qty * price).toFixed(2);
        calculateTotals();
    }

    quantityInput.addEventListener('input', updateRowTotal);
    priceInput.addEventListener('input', updateRowTotal);

    calculateTotals();
}

// Remove a line item from the invoice
function removeLineItem(itemId) {
    const row = document.querySelector(`tr[data-item-id="${itemId}"]`);
    if (row) {
        row.remove();
        // Renumber positions
        renumberPositions();
        calculateTotals();
    }
}

// Renumber all positions after deletion
function renumberPositions() {
    const rows = document.querySelectorAll('#lineItemsBody tr');
    rows.forEach((row, index) => {
        const posCell = row.querySelector('.pos-cell');
        if (posCell) {
            posCell.textContent = index + 1;
        }
    });
}

// Calculate totals (net, tax, gross)
function calculateTotals() {
    const rows = document.querySelectorAll('#lineItemsBody tr');
    let netTotal = 0;

    rows.forEach(row => {
        const totalInput = row.querySelector('.item-total');
        if (totalInput) {
            netTotal += parseFloat(totalInput.value) || 0;
        }
    });

    const taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
    const taxAmount = netTotal * (taxRate / 100);
    const grossTotal = netTotal + taxAmount;

    // Update display
    document.getElementById('netTotal').textContent = netTotal.toFixed(2) + ' €';
    document.getElementById('taxLabel').textContent = `${taxRate}% MwSt.:`;
    document.getElementById('taxAmount').textContent = taxAmount.toFixed(2) + ' €';
    document.getElementById('grossTotal').textContent = grossTotal.toFixed(2) + ' €';
    document.getElementById('finalTotal').innerHTML = `<strong>${grossTotal.toFixed(2)} €</strong>`;
}

// Generate PDF
function generatePDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Get form data
    const data = getFormData();

    // Set font
    doc.setFont('helvetica');

    // Header - Company Info (top left, small)
    doc.setFontSize(8);
    doc.text(`${data.companyName}, ${data.companyStreet}, ${data.companyCity}`, 20, 15);

    // Customer Address
    doc.setFontSize(11);
    doc.text(data.customerName, 20, 35);
    if (data.customerContact) {
        doc.text(data.customerContact, 20, 40);
    }
    doc.text(data.customerStreet, 20, 45);
    doc.text(data.customerCity, 20, 50);

    // Company Info (right side)
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(data.companyName, 140, 35);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(data.ownerName, 140, 40);
    doc.text(data.companyStreet, 140, 45);
    doc.text(data.companyCity, 140, 50);
    if (data.companyPhone) {
        doc.text(`Mob: ${data.companyPhone}`, 140, 55);
    }
    if (data.companyEmail) {
        doc.text(`E-Mail: ${data.companyEmail}`, 140, 60);
    }

    // Invoice Title and Details
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Rechnung Nr.', 20, 75);
    doc.text(data.invoiceNumber, 60, 75);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Rechnungsdatum: ${formatDate(data.invoiceDate)}`, 20, 82);
    doc.text(`Leistungsdatum: ${formatDate(data.serviceDate)}`, 20, 87);
    if (data.projectLocation) {
        doc.text(`Bauvorhaben: ${data.projectLocation}`, 20, 92);
    }
    if (data.taxId) {
        doc.text(`Steuer.-Nr.: ${data.taxId}`, 20, 97);
    }

    // Greeting
    doc.text('Sehr geehrte Damen und Herren,', 20, 110);
    doc.text('wir erlauben uns die erbrachte Leistung in Rechnung zu stellen.', 20, 115);

    // Line Items Table
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Rechnungsdetails', 20, 125);

    // Build table data
    const tableData = data.lineItems.map((item, index) => [
        (index + 1).toString(),
        item.description,
        item.quantity.toString(),
        item.unit,
        item.price.toFixed(2) + ' €',
        item.total.toFixed(2) + ' €'
    ]);

    doc.autoTable({
        startY: 130,
        head: [['Pos.', 'Beschreibung', 'Menge', 'Einheit', 'E-Preis', 'G-Preis']],
        body: tableData,
        theme: 'grid',
        headStyles: {
            fillColor: [102, 126, 234],
            fontSize: 9,
            fontStyle: 'bold'
        },
        bodyStyles: {
            fontSize: 9
        },
        columnStyles: {
            0: { cellWidth: 12 },
            1: { cellWidth: 75 },
            2: { cellWidth: 20 },
            3: { cellWidth: 20 },
            4: { cellWidth: 25 },
            5: { cellWidth: 25 }
        }
    });

    // Get Y position after table
    let finalY = doc.lastAutoTable.finalY + 10;

    // Totals
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Summe netto:', 130, finalY);
    doc.text(`${data.netTotal.toFixed(2)} €`, 175, finalY, { align: 'right' });

    doc.text(`${data.taxRate}% MwSt.:`, 130, finalY + 5);
    doc.text(`${data.taxAmount.toFixed(2)} €`, 175, finalY + 5, { align: 'right' });

    doc.text('Summe brutto:', 130, finalY + 10);
    doc.text(`${data.grossTotal.toFixed(2)} €`, 175, finalY + 10, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.text('Gesamtbetrag:', 130, finalY + 17);
    doc.text(`${data.grossTotal.toFixed(2)} €`, 175, finalY + 17, { align: 'right' });

    finalY += 25;

    // Small business notice if applicable
    if (data.smallBusiness) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text('Als Kleinunternehmer berechne ich gemäss (§19 Abs. 1 UStG) keine Umsatzsteuer.', 20, finalY);
        finalY += 5;
    }

    // Additional notes
    if (data.additionalNotes) {
        doc.setFontSize(9);
        const notes = doc.splitTextToSize(data.additionalNotes, 170);
        doc.text(notes, 20, finalY);
        finalY += (notes.length * 5);
    }

    // Payment info
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Bitte überweisen Sie den Betrag auf unser Konto:', 20, finalY + 5);

    // Bank details box
    finalY += 12;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Bankverbindung', 20, finalY);
    doc.setFont('helvetica', 'normal');
    doc.text(data.companyName, 20, finalY + 5);
    doc.text(data.ownerName, 20, finalY + 10);
    if (data.bankName) {
        doc.text(data.bankName, 20, finalY + 15);
    }
    doc.text(data.companyStreet, 20, finalY + 20);
    doc.text(data.companyCity, 20, finalY + 25);
    doc.text(`IBAN: ${data.iban}`, 20, finalY + 32);
    if (data.bic) {
        doc.text(`BIC: ${data.bic}`, 20, finalY + 37);
    }

    // Closing
    doc.setFontSize(10);
    doc.text('Vielen Dank und mit freundlichen Grüßen', 20, finalY + 50);
    doc.setFont('helvetica', 'bold');
    doc.text(data.ownerName, 20, finalY + 60);

    // Automatic invoice disclaimer if checked
    if (data.automaticInvoice) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.text('Dieses Dokument wurde maschinell erstellt und ist ohne Unterschrift gültig.', 20, finalY + 70);
    }

    // Save PDF
    doc.save(`Rechnung_${data.invoiceNumber}_${data.customerName.replace(/\s+/g, '_')}.pdf`);
}

// Get all form data
function getFormData() {
    // Get line items
    const rows = document.querySelectorAll('#lineItemsBody tr');
    const lineItems = [];

    rows.forEach(row => {
        const description = row.querySelector('.item-description').value;
        const quantity = parseFloat(row.querySelector('.item-quantity').value) || 0;
        const unit = row.querySelector('.item-unit').value;
        const price = parseFloat(row.querySelector('.item-price').value) || 0;
        const total = parseFloat(row.querySelector('.item-total').value) || 0;

        lineItems.push({ description, quantity, unit, price, total });
    });

    // Calculate totals
    let netTotal = 0;
    lineItems.forEach(item => {
        netTotal += item.total;
    });

    const taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
    const taxAmount = netTotal * (taxRate / 100);
    const grossTotal = netTotal + taxAmount;

    return {
        companyName: document.getElementById('companyName').value,
        ownerName: document.getElementById('ownerName').value,
        companyStreet: document.getElementById('companyStreet').value,
        companyCity: document.getElementById('companyCity').value,
        companyPhone: document.getElementById('companyPhone').value,
        companyEmail: document.getElementById('companyEmail').value,
        taxId: document.getElementById('taxId').value,
        bankName: document.getElementById('bankName').value,
        iban: document.getElementById('iban').value,
        bic: document.getElementById('bic').value,
        customerName: document.getElementById('customerName').value,
        customerContact: document.getElementById('customerContact').value,
        customerStreet: document.getElementById('customerStreet').value,
        customerCity: document.getElementById('customerCity').value,
        projectLocation: document.getElementById('projectLocation').value,
        invoiceNumber: document.getElementById('invoiceNumber').value,
        invoiceDate: document.getElementById('invoiceDate').value,
        serviceDate: document.getElementById('serviceDate').value,
        taxRate: taxRate,
        lineItems: lineItems,
        netTotal: netTotal,
        taxAmount: taxAmount,
        grossTotal: grossTotal,
        additionalNotes: document.getElementById('additionalNotes').value,
        smallBusiness: document.getElementById('smallBusiness').checked,
        automaticInvoice: document.getElementById('automaticInvoice').checked
    };
}

// Format date to DD.MM.YYYY
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

// Save draft to localStorage
function saveDraft() {
    const data = getFormData();
    localStorage.setItem('invoiceDraft', JSON.stringify(data));
    alert('✅ Entwurf erfolgreich gespeichert!');
}

// Load draft from localStorage
function loadDraft() {
    const savedData = localStorage.getItem('invoiceDraft');
    if (!savedData) {
        alert('❌ Kein gespeicherter Entwurf gefunden.');
        return;
    }

    try {
        const data = JSON.parse(savedData);

        // Populate form fields
        document.getElementById('companyName').value = data.companyName || '';
        document.getElementById('ownerName').value = data.ownerName || '';
        document.getElementById('companyStreet').value = data.companyStreet || '';
        document.getElementById('companyCity').value = data.companyCity || '';
        document.getElementById('companyPhone').value = data.companyPhone || '';
        document.getElementById('companyEmail').value = data.companyEmail || '';
        document.getElementById('taxId').value = data.taxId || '';
        document.getElementById('bankName').value = data.bankName || '';
        document.getElementById('iban').value = data.iban || '';
        document.getElementById('bic').value = data.bic || '';
        document.getElementById('customerName').value = data.customerName || '';
        document.getElementById('customerContact').value = data.customerContact || '';
        document.getElementById('customerStreet').value = data.customerStreet || '';
        document.getElementById('customerCity').value = data.customerCity || '';
        document.getElementById('projectLocation').value = data.projectLocation || '';
        document.getElementById('invoiceNumber').value = data.invoiceNumber || '';
        document.getElementById('invoiceDate').value = data.invoiceDate || '';
        document.getElementById('serviceDate').value = data.serviceDate || '';
        document.getElementById('taxRate').value = data.taxRate || 0;
        document.getElementById('additionalNotes').value = data.additionalNotes || '';
        document.getElementById('smallBusiness').checked = data.smallBusiness || false;

        // Clear existing line items
        document.getElementById('lineItemsBody').innerHTML = '';
        lineItemCounter = 0;

        // Add line items
        if (data.lineItems && data.lineItems.length > 0) {
            data.lineItems.forEach(item => {
                addLineItem(item.description, item.quantity, item.unit, item.price);
            });
        }

        calculateTotals();
        alert('✅ Entwurf erfolgreich geladen!');
    } catch (error) {
        alert('❌ Fehler beim Laden des Entwurfs.');
        console.error(error);
    }
}

// Clear form
function clearForm() {
    if (!confirm('🗑️ Möchten Sie wirklich das gesamte Formular leeren?')) {
        return;
    }

    // Reset all form fields including customer information
    document.getElementById('customerName').value = '';
    document.getElementById('customerContact').value = '';
    document.getElementById('customerStreet').value = '';
    document.getElementById('customerCity').value = '';
    document.getElementById('projectLocation').value = '';

    // Reset other fields
    document.getElementById('invoiceNumber').value = '';
    document.getElementById('additionalNotes').value = 'Der Rechnungsbetrag ist innerhalb von 14 Tagen nach Zugang fällig.';

    // Clear line items
    document.getElementById('lineItemsBody').innerHTML = '';
    lineItemCounter = 0;

    // Reset dates to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('invoiceDate').value = today;
    document.getElementById('serviceDate').value = today;

    // Reset customer dropdown
    document.getElementById('savedCustomers').value = '';

    calculateTotals();
}

// ==================== CUSTOMER MANAGEMENT ====================

// Initialize customer dropdown on page load
document.addEventListener('DOMContentLoaded', function () {
    refreshCustomerDropdown();
});

// Save customer to localStorage
function saveCustomer() {
    const customerName = document.getElementById('customerName').value.trim();

    if (!customerName) {
        alert('❌ Bitte geben Sie einen Kundennamen ein.');
        return;
    }

    const customerData = {
        name: customerName,
        contact: document.getElementById('customerContact').value,
        street: document.getElementById('customerStreet').value,
        city: document.getElementById('customerCity').value,
        projectLocation: document.getElementById('projectLocation').value
    };

    // Get existing customers from localStorage
    let customers = JSON.parse(localStorage.getItem('savedCustomers') || '{}');

    // Save or update customer
    customers[customerName] = customerData;
    localStorage.setItem('savedCustomers', JSON.stringify(customers));

    // Refresh dropdown
    refreshCustomerDropdown();

    // Select the newly saved customer
    document.getElementById('savedCustomers').value = customerName;

    alert(`✅ Kunde "${customerName}" erfolgreich gespeichert!`);
}

// Load customer from dropdown
function loadCustomer() {
    const selectedName = document.getElementById('savedCustomers').value;

    if (!selectedName) {
        return;
    }

    const customers = JSON.parse(localStorage.getItem('savedCustomers') || '{}');
    const customer = customers[selectedName];

    if (customer) {
        document.getElementById('customerName').value = customer.name || '';
        document.getElementById('customerContact').value = customer.contact || '';
        document.getElementById('customerStreet').value = customer.street || '';
        document.getElementById('customerCity').value = customer.city || '';
        document.getElementById('projectLocation').value = customer.projectLocation || '';
    }
}

// Delete currently selected customer
function deleteCustomer() {
    const selectedName = document.getElementById('savedCustomers').value;

    if (!selectedName) {
        alert('❌ Bitte wählen Sie einen Kunden aus der Liste aus.');
        return;
    }

    if (!confirm(`🗑️ Möchten Sie den Kunden "${selectedName}" wirklich löschen?`)) {
        return;
    }

    // Get existing customers
    let customers = JSON.parse(localStorage.getItem('savedCustomers') || '{}');

    // Delete customer
    delete customers[selectedName];
    localStorage.setItem('savedCustomers', JSON.stringify(customers));

    // Clear form fields
    document.getElementById('customerName').value = '';
    document.getElementById('customerContact').value = '';
    document.getElementById('customerStreet').value = '';
    document.getElementById('customerCity').value = '';
    document.getElementById('projectLocation').value = '';

    // Refresh dropdown
    refreshCustomerDropdown();

    alert(`✅ Kunde "${selectedName}" erfolgreich gelöscht!`);
}

// Refresh the customer dropdown list
function refreshCustomerDropdown() {
    const dropdown = document.getElementById('savedCustomers');
    const customers = JSON.parse(localStorage.getItem('savedCustomers') || '{}');

    // Clear existing options except the first one
    dropdown.innerHTML = '<option value="">-- Kunde auswählen --</option>';

    // Add customers to dropdown
    Object.keys(customers).sort().forEach(name => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        dropdown.appendChild(option);
    });
}
