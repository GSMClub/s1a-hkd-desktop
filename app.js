/**
 * Sổ Doanh Thu S1a-HKD - Application Logic
 * Implements LocalStorage database, state management, printing layout rendering, and backup options.
 */

// Application State
let appData = {
  settings: {
    name: '',
    address: '',
    tin: '',
    location: '',
    method: 'HKD đã hoạt động từ năm trước (kê khai 1 lần: 31/1)'
  },
  transactions: []
};

// Comments Added (1/5): Set the default period to the current system month and year so that when a month ends, the app automatically switches to the new month.
const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
let currentPeriod = `${currentYear}-${currentMonth}`;

// DOM Elements
const views = {};
const navButtons = {};
let activeTab = 'list';
let editingTxnId = null;
let confirmCallback = null;

function showCustomConfirm(title, message, callback) {
  document.getElementById('confirm-title').innerText = title;
  document.getElementById('confirm-message').innerText = message;
  confirmCallback = callback;
  document.getElementById('modal-confirm').classList.add('active');
}

// Initialize the Application
document.addEventListener('DOMContentLoaded', () => {
  initDOM();
  populatePeriodSelectors();
  loadData();
  setupEventListeners();
  switchTab('list');
  updateUI();
  lucide.createIcons();
});

// Automatically backup to local file on startup when pywebview is ready
// Comments Added (2/5): Check and restore data from the local backup file on startup if localStorage is empty, then save backup.
window.addEventListener('pywebviewready', () => {
  if (window.pywebview && window.pywebview.api) {
    if (window.pywebview.api.load_startup_backup) {
      window.pywebview.api.load_startup_backup().then(backupDataStr => {
        if (backupDataStr) {
          try {
            const backupData = JSON.parse(backupDataStr);
            if (backupData && (backupData.transactions || backupData.settings)) {
              const storedData = localStorage.getItem('s1a_hkd_data');
              if (!storedData || storedData === '{}') {
                appData = backupData;
                localStorage.setItem('s1a_hkd_initialized', 'true');
                saveToStorage();
                loadData();
                updateUI();
                showToast('📁 Đã tự động khôi phục dữ liệu từ file backup!');
              }
            }
          } catch (e) {
            console.error('Failed to parse startup backup data:', e);
          }
        }
        
        if (window.pywebview.api.save_startup_backup) {
          const dataJson = JSON.stringify(appData, null, 2);
          window.pywebview.api.save_startup_backup(dataJson);
        }
      }).catch(err => {
        console.error('Error loading startup backup:', err);
      });
    } else if (window.pywebview.api.save_startup_backup) {
      const dataJson = JSON.stringify(appData, null, 2);
      window.pywebview.api.save_startup_backup(dataJson);
    }
  }
});

function initDOM() {
  // Views
  views.list = document.getElementById('view-list');
  views.calendar = document.getElementById('view-calendar');
  views.export = document.getElementById('view-export');
  views.settings = document.getElementById('view-settings');

  // Nav Buttons
  navButtons.list = document.getElementById('nav-list');
  navButtons.calendar = document.getElementById('nav-calendar');
  navButtons.export = document.getElementById('nav-export');
  navButtons.settings = document.getElementById('nav-settings');
}

// Data Handling (LocalStorage)
function loadData() {
  const storedData = localStorage.getItem('s1a_hkd_data');
  const isInitialized = localStorage.getItem('s1a_hkd_initialized');
  
  if (storedData) {
    try {
      appData = JSON.parse(storedData);
      if (!appData.settings) appData.settings = {};
      if (!appData.transactions) appData.transactions = [];
    } catch (e) {
      console.error('Failed to parse local storage data', e);
    }
  } else if (!isInitialized) {
    // First time open: Inject mock data for demonstration
    appData.transactions = [
      { id: '1', date: '2026-05-02', description: 'Bán lẻ hàng tạp hóa khách lẻ', amount: 850000 },
      { id: '2', date: '2026-05-10', description: 'Giao nước ngọt cho quán ăn A', amount: 2400000 },
      { id: '3', date: '2026-05-15', description: 'Cung cấp nhu yếu phẩm công ty B', amount: 4500000 }
    ];
    appData.settings = {
      name: '',
      address: '',
      tin: '',
      location: '',
      method: ''
    };
    localStorage.setItem('s1a_hkd_initialized', 'true');
    saveToStorage();
  } else {
    // Explicitly cleared by user: keep empty
    appData = {
      settings: { name: '', address: '', tin: '', location: '', method: '' },
      transactions: []
    };
  }

  // Prepopulate settings forms
  document.getElementById('set-name').value = appData.settings.name || '';
  document.getElementById('set-address').value = appData.settings.address || '';
  document.getElementById('set-tin').value = appData.settings.tin || '';
  document.getElementById('set-location').value = appData.settings.location || '';
  if (appData.settings.method) {
    document.getElementById('set-method').value = appData.settings.method;
  }
}

function saveToStorage() {
  const dataJson = JSON.stringify(appData, null, 2);
  localStorage.setItem('s1a_hkd_data', dataJson);
  if (window.pywebview && window.pywebview.api && window.pywebview.api.save_startup_backup) {
    window.pywebview.api.save_startup_backup(dataJson);
  }
}

// Event Listeners
function setupEventListeners() {
  // Navigation
  Object.keys(navButtons).forEach(tab => {
    navButtons[tab].addEventListener('click', () => switchTab(tab));
  });

  // Floating Action Button & Modal
  const fab = document.getElementById('fab-add');
  const modalOverlay = document.getElementById('modal-add-txn');
  const btnCancel = document.getElementById('btn-txn-cancel');
  const btnClose = document.getElementById('btn-txn-close');
  const formTxn = document.getElementById('form-add-txn');

  const txnAmountInput = document.getElementById('txn-amount');
  const txnAmountPreview = document.getElementById('txn-amount-preview');

  if (txnAmountInput && txnAmountPreview) {
    txnAmountInput.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      if (val && val > 0) {
        txnAmountPreview.innerHTML = `= ${val.toLocaleString('vi-VN')} <span style="text-decoration: underline;">đ</span>`;
        txnAmountPreview.style.display = 'block';
      } else {
        txnAmountPreview.style.display = 'none';
        txnAmountPreview.innerHTML = '';
      }
    });
  }

  fab.addEventListener('click', () => {
    formTxn.reset();
    
    // Get the first and last day of the currently selected month
    const [yearStr, monthStr] = currentPeriod.split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr);
    const lastDay = new Date(year, month, 0).getDate();
    
    const minDate = `${yearStr}-${monthStr}-01`;
    const maxDate = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    
    const dateInput = document.getElementById('txn-date');
    dateInput.setAttribute('min', minDate);
    dateInput.setAttribute('max', maxDate);
    
    // Default date to today if today falls within currentPeriod, otherwise default to first day of currentPeriod
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth() + 1;
    
    if (todayYear === year && todayMonth === month) {
      const todayDayStr = String(today.getDate()).padStart(2, '0');
      dateInput.value = `${yearStr}-${monthStr}-${todayDayStr}`;
    } else {
      dateInput.value = minDate;
    }
    
    editingTxnId = null;
    document.querySelector('#modal-add-txn .modal-title').innerText = '+ Thêm doanh thu';
    
    if (txnAmountPreview) {
      txnAmountPreview.style.display = 'none';
      txnAmountPreview.innerHTML = '';
    }
    
    modalOverlay.classList.add('active');
  });

  const closeModal = () => {
    modalOverlay.classList.remove('active');
    editingTxnId = null;
    formTxn.reset();
    if (txnAmountPreview) {
      txnAmountPreview.style.display = 'none';
      txnAmountPreview.innerHTML = '';
    }
  };
  btnCancel.addEventListener('click', closeModal);
  if (btnClose) btnClose.addEventListener('click', closeModal);

  formTxn.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = document.getElementById('txn-date').value;
    const desc = document.getElementById('txn-desc').value;
    const amount = parseInt(document.getElementById('txn-amount').value) || 0;

    if (!date || !desc || amount <= 0) {
      showToast('⚠️ Vui lòng điền đầy đủ và đúng thông tin!');
      return;
    }

    if (editingTxnId) {
      // Update existing transaction
      const txn = appData.transactions.find(t => t.id === editingTxnId);
      if (txn) {
        txn.date = date;
        txn.description = desc;
        txn.amount = amount;
        showToast('✅ Đã cập nhật giao dịch thành công!');
      }
      editingTxnId = null;
    } else {
      // Create new transaction
      const newTxn = {
        id: Date.now().toString(),
        date,
        description: desc,
        amount
      };
      appData.transactions.push(newTxn);
      showToast('✅ Đã lưu giao dịch thành công!');
    }

    saveToStorage();
    
    // Automatically switch view to the added/edited transaction's month & year
    const [tYear, tMonth] = date.split('-');
    currentPeriod = `${tYear}-${tMonth}`;
    
    closeModal();
    formTxn.reset();
    if (txnAmountPreview) {
      txnAmountPreview.style.display = 'none';
      txnAmountPreview.innerHTML = '';
    }
    updateUI();
  });

  // Month selectors
  const headerMonthSelect = document.getElementById('header-month-select');
  const exportMonth = document.getElementById('export-month');

  if (headerMonthSelect) {
    headerMonthSelect.addEventListener('change', (e) => {
      currentPeriod = e.target.value;
      // Comments Added (3/5): Automatically navigate to the transactions list view when a month is clicked or selected from any section of the app.
      switchTab('list');
    });
  }

  exportMonth.addEventListener('change', (e) => {
    currentPeriod = e.target.value;
    updateUI();
  });

  // Custom Month Dropdown Toggle
  const headerMonthBtn = document.getElementById('header-month');
  const customDropdown = document.getElementById('custom-month-dropdown');
  
  if (headerMonthBtn && customDropdown) {
    headerMonthBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      customDropdown.classList.toggle('active');
      
      // Scroll selected item into view when opening
      if (customDropdown.classList.contains('active')) {
        const selectedItem = customDropdown.querySelector('.custom-dropdown-item.selected');
        if (selectedItem) {
          selectedItem.scrollIntoView({ behavior: 'auto', block: 'nearest' });
        }
      }
    });

    // Close when clicking outside
    window.addEventListener('click', (e) => {
      if (!e.target.closest('#month-selector-container')) {
        customDropdown.classList.remove('active');
      }
    });
  }

  // Setup horizontal month tabs
  setupMonthTabs();

  // Settings Save
  document.getElementById('form-settings').addEventListener('submit', (e) => {
    e.preventDefault();
    appData.settings.name = document.getElementById('set-name').value;
    appData.settings.address = document.getElementById('set-address').value;
    appData.settings.tin = document.getElementById('set-tin').value;
    appData.settings.location = document.getElementById('set-location').value;
    appData.settings.method = document.getElementById('set-method').value;

    saveToStorage();
    updateUI();
    showToast('💾 Đã lưu thông tin hộ kinh doanh!');
  });

  // Tax reminders
  document.getElementById('btn-copy-reminder').addEventListener('click', () => {
    const reminderText = document.getElementById('reminder-text').innerText;
    navigator.clipboard.writeText(reminderText).then(() => {
      showToast('📋 Đã sao chép nội dung thông báo!');
    });
  });

  document.getElementById('btn-create-reminder').addEventListener('click', () => {
    showToast('🔔 Đang gửi thông báo nhắc nhở qua hệ thống...');
  });

  // Data backup operations
  document.getElementById('btn-export-json').addEventListener('click', exportBackup);
  document.getElementById('file-import').addEventListener('change', importBackup);
  document.getElementById('btn-clear-db').addEventListener('click', clearDatabase);

  // Custom Confirm Dialog event handlers
  document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
    document.getElementById('modal-confirm').classList.remove('active');
    confirmCallback = null;
  });

  document.getElementById('btn-confirm-ok').addEventListener('click', () => {
    document.getElementById('modal-confirm').classList.remove('active');
    if (confirmCallback) {
      confirmCallback();
    }
    confirmCallback = null;
  });

  // Printing
  document.getElementById('btn-print-view').addEventListener('click', openPrintPreview);
  document.getElementById('btn-close-print').addEventListener('click', closePrintPreview);
  document.getElementById('btn-do-print').addEventListener('click', () => {
    window.print();
  });

  // Excel exports
  const btnExportExcelMonth = document.getElementById('btn-export-excel-month');
  const btnExportExcelYear = document.getElementById('btn-export-excel-year');

  if (btnExportExcelMonth) {
    btnExportExcelMonth.addEventListener('click', () => {
      const selectedMonth = document.getElementById('excel-month-select').value;
      exportToExcel(selectedMonth, false);
    });
  }

  if (btnExportExcelYear) {
    btnExportExcelYear.addEventListener('click', () => {
      const selectedYear = document.getElementById('excel-year-select').value;
      exportToExcel(selectedYear, true);
    });
  }

  // Desktop interactive features
  setupDragAndDropDelegation();
  setupContextMenus();
  setupFileDragAndDrop();
}

// Switch tabs
function switchTab(tabId) {
  activeTab = tabId;
  
  // Reset scroll position to top when switching tabs
  const appContainer = document.querySelector('.app-container');
  if (appContainer) {
    appContainer.scrollTop = 0;
  }
  
  // Update view visibility
  Object.keys(views).forEach(tab => {
    if (tab === tabId) {
      views[tab].classList.add('active');
    } else {
      views[tab].classList.remove('active');
    }
  });

  // Update nav highlight
  Object.keys(navButtons).forEach(tab => {
    if (tab === tabId) {
      navButtons[tab].classList.add('active');
    } else {
      navButtons[tab].classList.remove('active');
    }
  });

  // Show/Hide Floating Action Button based on tab
  const fab = document.getElementById('fab-add');
  if (tabId === 'list') {
    fab.style.display = 'flex';
  } else {
    fab.style.display = 'none';
  }

  updateUI();
}

// Main UI updater
function updateUI() {
  updateHeaderMonth();
  
  // Get filtered transactions for the current period (YYYY-MM)
  const txns = getFilteredTransactions();
  const total = txns.reduce((sum, item) => sum + item.amount, 0);

  // Update stats cards
  document.getElementById('summary-total').innerText = formatVND(total);
  document.getElementById('summary-count').innerText = `${txns.length} giao dịch`;

  // Render lists based on active tab
  if (activeTab === 'list') {
    renderLedgerList(txns);
  } else if (activeTab === 'calendar') {
    renderCalendarSection();
  }
}

function getFilteredTransactions() {
  return appData.transactions.filter(item => {
    return item.date.startsWith(currentPeriod);
  });
}

function updateHeaderMonth() {
  const [year, month] = currentPeriod.split('-');
  const formattedStr = `Tháng ${parseInt(month)}/${year}`;
  
  document.getElementById('month-display-header').innerText = formattedStr;
  document.getElementById('export-month').value = currentPeriod;
  
  const headerSelect = document.getElementById('header-month-select');
  if (headerSelect) headerSelect.value = currentPeriod;

  // Update custom dropdown selected item class
  const customItems = document.querySelectorAll('.custom-dropdown-item');
  customItems.forEach(item => {
    if (item.getAttribute('data-value') === currentPeriod) {
      item.classList.add('selected');
    } else {
      item.classList.remove('selected');
    }
  });

  // Update month tabs visual state
  updateMonthTabsUI();
}

function triggerMonthSelector() {
  // Simple prompt-based selector for this prototype
  const newMonth = prompt("Nhập kỳ kê khai mới (Định dạng: YYYY-MM, ví dụ: 2026-05):", currentPeriod);
  if (newMonth && /^\d{4}-\d{2}$/.test(newMonth)) {
    currentPeriod = newMonth;
    updateUI();
    showToast(`📅 Đã chuyển sang kỳ ${newMonth}`);
  } else if (newMonth) {
    showToast('⚠️ Định dạng không đúng (Ví dụ: 2026-05)');
  }
}

// Render ledger rows
function renderLedgerList(txns) {
  const listContainer = document.getElementById('ledger-list-container');
  const emptyState = document.getElementById('ledger-empty');

  if (txns.length === 0) {
    listContainer.innerHTML = '';
    emptyState.style.display = 'flex';
    return;
  }

  emptyState.style.display = 'none';
  
  // Sort transactions by date descending
  const sortedTxns = [...txns].sort((a, b) => new Date(b.date) - new Date(a.date));

  listContainer.innerHTML = sortedTxns.map(item => {
    const formattedDate = formatDateVN(item.date);
    return `
      <div class="ledger-item" data-id="${item.id}" draggable="true" onclick="openEditModal('${item.id}')">
        <div class="ledger-item-left">
          <div class="ledger-item-date">
            <i data-lucide="calendar" class="nav-icon" style="width:14px;height:14px;color:var(--text-light)"></i>
            ${formattedDate}
          </div>
          <div class="ledger-item-desc">${item.description}</div>
        </div>
        <div class="ledger-item-right">
          <div class="ledger-item-amount">${formatVND(item.amount)}</div>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

window.deleteTransaction = function(id) {
  showCustomConfirm(
    'Xác nhận xóa',
    'Bạn có chắc chắn muốn xóa giao dịch này? Hành động này không thể hoàn tác.',
    () => {
      appData.transactions = appData.transactions.filter(item => item.id !== id);
      saveToStorage();
      updateUI();
      showToast('🗑️ Đã xóa giao dịch.');
    }
  );
};

// Render Calendar deadlines
function renderCalendarSection() {
  const activeYear = parseInt(currentPeriod.split('-')[0]);
  const deadlineYear = activeYear + 1;
  const today = new Date();
  const deadline = new Date(`${deadlineYear}-01-31`);
  const diffTime = deadline - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const counterBadge = document.getElementById('deadline-counter-badge');
  
  if (diffDays > 0) {
    counterBadge.innerText = `📅 Còn ${diffDays} ngày`;
    counterBadge.className = "milestone-badge";
  } else {
    counterBadge.innerText = `📅 Quá hạn`;
    counterBadge.className = "milestone-badge alert";
  }

  // Update dynamic template text in reminder box
  const reminderBox = document.getElementById('reminder-text');
  const remainingDaysText = diffDays > 0 ? `(còn ${diffDays} ngày)` : '(đã quá hạn)';
  
  const template = `🔔 NHẮC KÊ KHAI DOANH THU – NHÓM 1 HKD
==============================
==============================
📅 HKD ĐÃ HOẠT ĐỘNG – 1 MỐC KÊ KHAI:
   Hạn: 31/1/${deadlineYear} – Khai DT cả năm ${activeYear} ${remainingDaysText}
==============================
✅ Nhóm 1 (DT <= 1 tỷ/năm):
   • Miễn GTGT và TNCN
   • Chỉ kê khai doanh thu
   • Không bắt buộc hóa đơn
==============================
📌 Các bước:
1. Kiểm tra sổ S1a-HKD đầy đủ
2. Lập tờ khai doanh thu HKD
3. Nộp qua eTax Mobile hoặc CQT
==============================
🏫 Căn cứ: NĐ 141/2026/NĐ-CP
TT 152/2025/TT-BTC (31/12/2025)`;

  reminderBox.innerText = template;
}

// Print Preview rendering
function openPrintPreview() {
  const overlay = document.getElementById('print-preview-overlay');
  
  // Fill details
  document.getElementById('print-hkd-name').innerText = appData.settings.name || '.............................................';
  document.getElementById('print-hkd-address').innerText = appData.settings.address || '.............................................';
  document.getElementById('print-hkd-tin').innerText = appData.settings.tin || '.............................................';
  document.getElementById('print-hkd-location').innerText = appData.settings.location || '.............................................';
  
  const [year, month] = currentPeriod.split('-');
  document.getElementById('print-period-title').innerText = `Kỳ kê khai: Tháng ${parseInt(month)}/${year}`;
  
  // Render print rows
  const txns = getFilteredTransactions();
  const printTableBody = document.getElementById('print-table-body');
  
  if (txns.length === 0) {
    printTableBody.innerHTML = `
      <tr>
        <td colspan="3" style="text-align: center; font-style: italic;">Chưa có dữ liệu trong tháng này</td>
      </tr>
      <tr class="total-row">
        <td colspan="2">Tổng cộng</td>
        <td class="text-right">0</td>
      </tr>
    `;
  } else {
    // Sort ascending for print ledger
    const sorted = [...txns].sort((a, b) => new Date(a.date) - new Date(b.date));
    let rowsHTML = sorted.map((item, idx) => {
      return `
        <tr>
          <td>${formatDateVN(item.date)}</td>
          <td class="text-left">${item.description}</td>
          <td class="text-right">${formatNumber(item.amount)}</td>
        </tr>
      `;
    }).join('');

    const total = txns.reduce((sum, item) => sum + item.amount, 0);
    rowsHTML += `
      <tr class="total-row">
        <td colspan="2">Tổng cộng</td>
        <td class="text-right">${formatNumber(total)}</td>
      </tr>
    `;
    printTableBody.innerHTML = rowsHTML;
  }

  // Current Date Sign-off is static in HTML as per A3_1.png

  overlay.classList.add('active');
}

function closePrintPreview() {
  document.getElementById('print-preview-overlay').classList.remove('active');
}

// Backup & Restore
function exportBackup() {
  const dataStr = JSON.stringify(appData, null, 2);
  const exportFileDefaultName = `S1A_HKD_Backup_${currentPeriod}.json`;
  
  if (window.pywebview && window.pywebview.api && window.pywebview.api.save_backup) {
    window.pywebview.api.save_backup(dataStr, exportFileDefaultName).then(success => {
      if (success) {
        showToast('📥 Đã lưu file backup thành công!');
      } else {
        showToast('⚠️ Lưu file backup thất bại hoặc đã hủy!');
      }
    }).catch(err => {
      console.error(err);
      fallbackExportBackup(dataStr, exportFileDefaultName);
    });
  } else {
    fallbackExportBackup(dataStr, exportFileDefaultName);
  }
}

function fallbackExportBackup(dataStr, exportFileDefaultName) {
  const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileDefaultName);
  linkElement.click();
  showToast('📥 Đã tải file backup thành công!');
}

function importBackup(e) {
  const fileReader = new FileReader();
  fileReader.onload = function(event) {
    try {
      const parsedData = JSON.parse(event.target.result);
      if (parsedData.settings || parsedData.transactions) {
        appData = {
          settings: parsedData.settings || {},
          transactions: parsedData.transactions || []
        };
        saveToStorage();
        loadData();
        updateUI();
        showToast('📁 Đã phục hồi dữ liệu từ file JSON!');
      } else {
        showToast('⚠️ Định dạng file backup không đúng!');
      }
    } catch (e) {
      showToast('⚠️ Không thể đọc file. Lỗi dữ liệu!');
    }
  };
  if (e.target.files[0]) {
    fileReader.readAsText(e.target.files[0]);
  }
}

function clearDatabase() {
  showCustomConfirm(
    'CẢNH BÁO XÓA SẠCH DỮ LIỆU',
    'Cảnh báo: Hành động này sẽ xóa toàn bộ dữ liệu (giao dịch, cài đặt) trong ứng dụng và file backup. Bạn có chắc chắn muốn xóa?',
    () => {
      // Clear localStorage but keep the initialized flag so mock data is not re-injected
      localStorage.setItem('s1a_hkd_initialized', 'true');
      localStorage.removeItem('s1a_hkd_data');
      
      appData = {
        settings: { name: '', address: '', tin: '', location: '', method: '' },
        transactions: []
      };
      
      // Reset inputs immediately in UI
      document.getElementById('set-name').value = '';
      document.getElementById('set-address').value = '';
      document.getElementById('set-tin').value = '';
      document.getElementById('set-location').value = '';
      
      saveToStorage();
      updateUI();
      
      // Delete the backup file
      if (window.pywebview && window.pywebview.api && window.pywebview.api.clear_backup_file) {
        window.pywebview.api.clear_backup_file();
      }
      
      showToast('🗑️ Đã xóa sạch toàn bộ dữ liệu.');
    }
  );
}

// Helpers
function formatVND(amount) {
  return amount.toLocaleString('vi-VN') + ' đ';
}

function formatNumber(amount) {
  return amount.toLocaleString('vi-VN');
}

function formatDateVN(dateStr) {
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

// Show feedback Toast
function showToast(message) {
  const toast = document.getElementById('toast');
  
  // Set innerText but preserve any inner icon elements if needed, or just insert direct message
  toast.innerHTML = `<span>${message}</span>`;
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// Custom Drag and Drop for transaction reordering (Event Delegation)
function setupDragAndDropDelegation() {
  const listContainer = document.getElementById('ledger-list-container');
  let draggedItemId = null;

  listContainer.addEventListener('dragstart', (e) => {
    const item = e.target.closest('.ledger-item');
    if (item) {
      draggedItemId = item.getAttribute('data-id');
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedItemId);
    }
  });

  listContainer.addEventListener('dragend', (e) => {
    const item = e.target.closest('.ledger-item');
    if (item) {
      item.classList.remove('dragging');
    }
    document.querySelectorAll('.ledger-item.drag-over').forEach(el => {
      el.classList.remove('drag-over');
    });
  });

  listContainer.addEventListener('dragover', (e) => {
    e.preventDefault();
    const item = e.target.closest('.ledger-item');
    if (item && item.getAttribute('data-id') !== draggedItemId) {
      if (!item.classList.contains('drag-over')) {
        document.querySelectorAll('.ledger-item.drag-over').forEach(el => {
          if (el !== item) el.classList.remove('drag-over');
        });
        item.classList.add('drag-over');
      }
    }
  });

  listContainer.addEventListener('dragleave', (e) => {
    const item = e.target.closest('.ledger-item');
    if (item) {
      item.classList.remove('drag-over');
    }
  });

  listContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    const targetItem = e.target.closest('.ledger-item');
    if (targetItem) {
      const targetId = targetItem.getAttribute('data-id');
      if (draggedItemId && targetId && draggedItemId !== targetId) {
        reorderTransactions(draggedItemId, targetId);
      }
    }
    document.querySelectorAll('.ledger-item.drag-over').forEach(el => {
      el.classList.remove('drag-over');
    });
  });
}

function reorderTransactions(sourceId, targetId) {
  // Sort transactions exactly how they are rendered on screen
  const sortedTxns = [...appData.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  
  const sourceIndex = sortedTxns.findIndex(t => t.id === sourceId);
  const targetIndex = sortedTxns.findIndex(t => t.id === targetId);
  
  if (sourceIndex !== -1 && targetIndex !== -1) {
    const sourceTxn = sortedTxns[sourceIndex];
    const targetTxn = sortedTxns[targetIndex];
    
    // Change date to target date so it stays in the correct group
    sourceTxn.date = targetTxn.date;
    
    // Move inside sorted list
    const [removed] = sortedTxns.splice(sourceIndex, 1);
    
    // Find target index again because array changed size
    const newTargetIndex = sortedTxns.findIndex(t => t.id === targetId);
    sortedTxns.splice(newTargetIndex, 0, removed);
    
    // Save the new aligned list back to database
    appData.transactions = sortedTxns;
    
    saveToStorage();
    updateUI();
    showToast('↕️ Đã di chuyển giao dịch.');
  }
}

// Custom Right-Click Context Menu
function setupContextMenus() {
  const menu = document.getElementById('custom-context-menu');
  const listContainer = document.getElementById('ledger-list-container');
  
  window.addEventListener('click', (e) => {
    if (!e.target.closest('#custom-context-menu')) {
      menu.style.display = 'none';
    }
  });

  listContainer.addEventListener('contextmenu', (e) => {
    const item = e.target.closest('.ledger-item');
    if (item) {
      e.preventDefault();
      const id = item.getAttribute('data-id');
      menu.setAttribute('data-target-id', id);
      
      menu.style.display = 'block';
      
      // Position menu
      let x = e.clientX + window.scrollX;
      let y = e.clientY + window.scrollY;
      
      // Keep inside screen bounds
      const menuWidth = 170;
      const menuHeight = 130;
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      
      if (e.clientX + menuWidth > windowWidth) {
        x = window.scrollX + windowWidth - menuWidth - 10;
      }
      if (e.clientY + menuHeight > windowHeight) {
        y = window.scrollY + windowHeight - menuHeight - 10;
      }
      
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
    }
  });

  document.getElementById('ctx-edit').addEventListener('click', () => {
    const id = menu.getAttribute('data-target-id');
    if (id) openEditModal(id);
    menu.style.display = 'none';
  });

  document.getElementById('ctx-duplicate').addEventListener('click', () => {
    const id = menu.getAttribute('data-target-id');
    if (id) duplicateTransaction(id);
    menu.style.display = 'none';
  });

  document.getElementById('ctx-delete').addEventListener('click', () => {
    const id = menu.getAttribute('data-target-id');
    if (id) deleteTransaction(id);
    menu.style.display = 'none';
  });
}

window.openEditModal = function(id) {
  const txn = appData.transactions.find(t => t.id === id);
  if (!txn) return;
  
  editingTxnId = id;
  
  // Set modal title
  document.querySelector('#modal-add-txn .modal-title').innerText = '✏️ Sửa doanh thu';
  
  // Populate fields and restrict dates to the transaction's month
  const dateInput = document.getElementById('txn-date');
  const [yearStr, monthStr] = txn.date.split('-');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);
  const lastDay = new Date(year, month, 0).getDate();
  
  const minDate = `${yearStr}-${monthStr}-01`;
  const maxDate = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
  
  dateInput.setAttribute('min', minDate);
  dateInput.setAttribute('max', maxDate);
  dateInput.value = txn.date;
  
  document.getElementById('txn-desc').value = txn.description;
  document.getElementById('txn-amount').value = txn.amount;
  
  // Trigger preview update
  const txnAmountPreview = document.getElementById('txn-amount-preview');
  if (txnAmountPreview) {
    txnAmountPreview.innerHTML = `= ${txn.amount.toLocaleString('vi-VN')} <span style="text-decoration: underline;">đ</span>`;
    txnAmountPreview.style.display = 'block';
  }
  
  // Open modal
  document.getElementById('modal-add-txn').classList.add('active');
};

function duplicateTransaction(id) {
  const txn = appData.transactions.find(t => t.id === id);
  if (!txn) return;
  
  const cloned = {
    id: Date.now().toString(),
    date: txn.date,
    description: `${txn.description} (Bản sao)`,
    amount: txn.amount
  };
  
  appData.transactions.push(cloned);
  saveToStorage();
  updateUI();
  showToast('📋 Đã nhân bản giao dịch.');
}

// Drag and Drop File JSON Import with Drag Counter & Navigation Prevention
function setupFileDragAndDrop() {
  const overlay = document.getElementById('drag-drop-overlay');
  let dragCounter = 0;
  
  // Prevent default window navigation behavior on dragging files
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
  });

  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounter++;
      overlay.classList.add('active');
    }
  });

  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        overlay.classList.remove('active');
      }
    }
  });

  overlay.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    overlay.classList.remove('active');
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.json')) {
        handleFileDrop(file);
      } else {
        showToast('⚠️ Vui lòng thả file có định dạng .json!');
      }
    }
  });
}

function handleFileDrop(file) {
  const fileReader = new FileReader();
  fileReader.onload = function(event) {
    try {
      const parsedData = JSON.parse(event.target.result);
      if (parsedData.settings || parsedData.transactions) {
        appData = {
          settings: parsedData.settings || {},
          transactions: parsedData.transactions || []
        };
        saveToStorage();
        loadData();
        updateUI();
        showToast('📁 Đã phục hồi dữ liệu từ file JSON!');
      } else {
        showToast('⚠️ Định dạng file backup không đúng!');
      }
    } catch (e) {
      showToast('⚠️ Không thể đọc file. Lỗi dữ liệu!');
    }
  };
  fileReader.readAsText(file);
}

// Horizontal Month Tabs Setup
function setupMonthTabs() {
  const tabsScroll = document.getElementById('month-tabs-scroll');
  const tabs = document.querySelectorAll('.month-tab');
  const navPrev = document.getElementById('month-nav-prev');
  const navNext = document.getElementById('month-nav-next');
  
  if (tabsScroll && tabs && navPrev && navNext) {
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const month = tab.getAttribute('data-month');
        const year = currentPeriod.split('-')[0];
        currentPeriod = `${year}-${month}`;
        // Comments Added (4/5): Take the user to the list page of that month automatically on click, regardless of their current section.
        switchTab('list');
      });
    });

    navPrev.addEventListener('click', () => {
      tabsScroll.scrollBy({ left: -150, behavior: 'smooth' });
    });

    navNext.addEventListener('click', () => {
      tabsScroll.scrollBy({ left: 150, behavior: 'smooth' });
    });
  }
}

function updateMonthTabsUI() {
  const currentMonth = currentPeriod.split('-')[1];
  const tabs = document.querySelectorAll('.month-tab');
  const tabsScroll = document.getElementById('month-tabs-scroll');
  
  if (tabs && tabs.length > 0) {
    tabs.forEach(tab => {
      if (tab.getAttribute('data-month') === currentMonth) {
        tab.classList.add('active');
        // Scroll active month pill into view within horizontal box
        if (tabsScroll) {
          tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      } else {
        tab.classList.remove('active');
      }
    });
  }
}

// Dynamically generate all periods from 2025 to future years to support any date past 2026
function populatePeriodSelectors() {
  const headerSelect = document.getElementById('header-month-select');
  const exportSelect = document.getElementById('export-month');
  const customDropdown = document.getElementById('custom-month-dropdown');
  const excelMonthSelect = document.getElementById('excel-month-select');
  const excelYearSelect = document.getElementById('excel-year-select');
  
  if (!headerSelect || !exportSelect) return;
  
  const savedVal = currentPeriod;
  headerSelect.innerHTML = '';
  exportSelect.innerHTML = '';
  if (customDropdown) customDropdown.innerHTML = '';
  if (excelMonthSelect) excelMonthSelect.innerHTML = '';
  if (excelYearSelect) excelYearSelect.innerHTML = '';
  
  const currentYear = new Date().getFullYear();
  const startYear = 2025; // Regulation start
  const endYear = Math.max(currentYear + 2, 2030); // Support future years dynamically
  
  for (let year = startYear; year <= endYear; year++) {
    // Populate excel year select
    if (excelYearSelect) {
      const optY = document.createElement('option');
      optY.value = String(year);
      optY.innerText = `Năm ${year}`;
      if (year === currentYear) optY.selected = true;
      excelYearSelect.appendChild(optY);
    }

    for (let month = 1; month <= 12; month++) {
      const val = `${year}-${String(month).padStart(2, '0')}`;
      const text = `Tháng ${month}/${year}`;
      
      const opt1 = document.createElement('option');
      opt1.value = val;
      opt1.innerText = text;
      if (val === savedVal) opt1.selected = true;
      headerSelect.appendChild(opt1);
      
      const opt2 = document.createElement('option');
      opt2.value = val;
      opt2.innerText = text;
      if (val === savedVal) opt2.selected = true;
      exportSelect.appendChild(opt2);

      // Populate excel month select
      if (excelMonthSelect) {
        const opt3 = document.createElement('option');
        opt3.value = val;
        opt3.innerText = text;
        if (val === savedVal) opt3.selected = true;
        excelMonthSelect.appendChild(opt3);
      }

      // Populate custom dropdown
      if (customDropdown) {
        const item = document.createElement('div');
        item.className = 'custom-dropdown-item';
        if (val === savedVal) item.classList.add('selected');
        item.setAttribute('data-value', val);
        item.innerText = text;
        item.addEventListener('click', () => {
          currentPeriod = val;
          // Comments Added (5/5): Automatically switch views to display the transactions list of the clicked month.
          switchTab('list');
          customDropdown.classList.remove('active');
        });
        customDropdown.appendChild(item);
      }
    }
  }
}

// Export data to Excel (.xlsx) or CSV fallback
function exportToExcel(period, isYearly = false) {
  let txns = [];
  let periodTitle = "";
  let filename = "";

  if (isYearly) {
    const yearStr = period; // e.g. "2026"
    txns = appData.transactions.filter(item => item.date.startsWith(yearStr));
    txns.sort((a, b) => new Date(a.date) - new Date(b.date));
    periodTitle = `Kỳ kê khai: Cả năm ${yearStr}`;
    filename = `S1A_HKD_BaoCao_Nam_${yearStr}.xlsx`;
  } else {
    const [yearStr, monthStr] = period.split('-');
    txns = appData.transactions.filter(item => item.date.startsWith(period));
    txns.sort((a, b) => new Date(a.date) - new Date(b.date));
    periodTitle = `Kỳ kê khai: Tháng ${parseInt(monthStr)}/${yearStr}`;
    filename = `S1A_HKD_BaoCao_Thang_${monthStr}_${yearStr}.xlsx`;
  }

  // Get business details
  const name = appData.settings.name || '.............................................';
  const address = appData.settings.address || '.............................................';
  const tin = appData.settings.tin || '.............................................';
  const location = appData.settings.location || '.............................................';

  // Construct Data Array
  const data = [
    ['HỘ, CÁ NHÂN KINH DOANH:', name, ''],
    ['Địa chỉ:', address, ''],
    ['Mã số thuế:', tin, ''],
    ['', '', ''],
    ['SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ', '', ''],
    [`Địa điểm kinh doanh: ${location}`, '', ''],
    [periodTitle, '', ''],
    ['Đơn vị tính: đồng', '', ''],
    ['', '', ''],
    ['Ngày tháng', 'Diễn giải', 'Số tiền (đồng)']
  ];

  let totalAmount = 0;
  txns.forEach(t => {
    const formattedDate = formatDateVN(t.date);
    data.push([formattedDate, t.description, t.amount]);
    totalAmount += t.amount;
  });

  data.push(['Tổng cộng', '', totalAmount]);

  if (window.XLSX) {
    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(data);

    // Merge title and subtitle rows
    ws['!merges'] = [
      { s: { r: 4, c: 0 }, e: { r: 4, c: 2 } }, // Merge SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ
      { s: { r: 5, c: 0 }, e: { r: 5, c: 2 } }, // Merge Địa điểm kinh doanh
      { s: { r: 6, c: 0 }, e: { r: 6, c: 2 } }, // Merge periodTitle
      { s: { r: data.length - 1, c: 0 }, e: { r: data.length - 1, c: 1 } } // Merge "Tổng cộng" and empty cell
    ];

    // Set column widths
    ws['!cols'] = [
      { wch: 18 }, // Date
      { wch: 50 }, // Description
      { wch: 22 }  // Amount
    ];

    // Apply cell formatting for amounts (currency style without symbol)
    const startRow = 10;
    const endRow = data.length - 1;
    for (let r = startRow; r <= endRow; r++) {
      const cellRef = XLSX.utils.encode_cell({ r: r, c: 2 });
      if (ws[cellRef]) {
        ws[cellRef].t = 'n'; // Numeric type
        ws[cellRef].z = '#,##0'; // Thousand separator format
      }
    }

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "S1a-HKD");

    // Check if we are running in the pywebview environment
    if (window.pywebview && window.pywebview.api && window.pywebview.api.save_file) {
      // Generate Excel file as base64 string
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
      window.pywebview.api.save_file(wbout, filename, true).then(success => {
        if (success) {
          showToast('📊 Đã xuất file Excel thành công!');
        } else {
          showToast('⚠️ Xuất file Excel thất bại hoặc đã hủy!');
        }
      }).catch(err => {
        console.error(err);
        XLSX.writeFile(wb, filename);
        showToast('📊 Đã xuất file Excel thành công!');
      });
    } else {
      XLSX.writeFile(wb, filename);
      showToast('📊 Đã xuất file Excel thành công!');
    }
  } else {
    // Fallback: download CSV with UTF-8 BOM
    let csvContent = "\uFEFF"; // UTF-8 BOM
    data.forEach(row => {
      const escapedRow = row.map(val => {
        if (val === undefined || val === null) return "";
        let str = String(val);
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          str = '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      });
      csvContent += escapedRow.join(",") + "\n";
    });

    const csvFilename = filename.replace('.xlsx', '.csv');
    
    if (window.pywebview && window.pywebview.api && window.pywebview.api.save_file) {
      window.pywebview.api.save_file(csvContent, csvFilename, false).then(success => {
        if (success) {
          showToast('📊 Đã xuất file CSV thành công!');
        } else {
          showToast('⚠️ Xuất file CSV thất bại hoặc đã hủy!');
        }
      }).catch(err => {
        console.error(err);
        fallbackDownloadCSV(csvContent, csvFilename);
      });
    } else {
      fallbackDownloadCSV(csvContent, csvFilename);
    }
  }
}

function fallbackDownloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('📊 Đã tải file CSV (Không tải được thư viện Excel)!');
}




