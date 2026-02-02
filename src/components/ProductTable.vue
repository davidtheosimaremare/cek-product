<template>
  <div class="product-container">
    <div class="header-section">
      <h1>Data Produk Accurate</h1>
      <p>Daftar Barang & Jasa dari Accurate Online</p>
    </div>

    <div class="filter-card">
      
      <div class="filter-group">
        <div class="filter-item">
          <label>Tipe Barang</label>
          <select v-model="selectedType" @change="handleFilter">
            <option value="">Semua Tipe</option>
            <option value="INVENTORY">Persediaan</option>
            <option value="NON_INVENTORY">Non Persediaan</option>
            <option value="SERVICE">Jasa</option>
            <option value="GROUP">Grup</option>
          </select>
        </div>

        <div class="filter-item">
          <label>Seri Sinova (Tag)</label>
          <div class="tag-input-container">
            <div class="tags-wrapper" v-if="selectedSeries.length">
               <span v-for="tag in selectedSeries" :key="tag" class="tag-chip">
                 {{ tag }}
                 <button @click="removeSeriesTag(tag)"><X :size="14" /></button>
               </span>
            </div>
            <input 
              v-model="seriesInput" 
              @keydown.enter.prevent="addSeriesTag" 
              placeholder="Ketik & Enter (misal: VJ, MT)"
              class="tag-input"
            />
          </div>
        </div>
      </div>

        <div class="action-group">
        <button @click="exportData" :disabled="loading || filteredProducts.length === 0" class="action-btn outline">
          <Download :size="18" />
          Export Excel
        </button>
        <div class="count-badge" v-if="!loading">
          <span class="count-val">{{ filteredProducts.length }}</span> Produk
          <span class="separator">|</span>
          <span class="count-val">{{ totalStock }}</span> Unit Stok
        </div>
        <button @click="refreshData" :disabled="loading" class="refresh-btn">
          <RefreshCw :class="{ 'spinning': loading }" />
          {{ loading ? 'Memuat...' : 'Refresh' }}
        </button>
      </div>
    </div>

    <div v-if="error" class="error-banner">
      <AlertCircle class="icon" />
      <span class="error-msg">{{ error }}</span>
    </div>

    <div class="table-wrapper">
      <table v-if="filteredProducts.length > 0">
        <thead>
          <tr>
            <th>Kode Barang</th>
            <th>Nama Barang</th>
            <th>Tipe</th>
            <th>Kategori</th>
            <th class="text-right">Harga Satuan</th>
            <th class="text-right">Stok Gudang</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="product in filteredProducts" :key="product.id">
            <td class="code-col">{{ product.no }}</td>
            <td class="name-col">{{ product.name }}</td>
            <td>
              <span :class="['type-badge', product.itemType?.toLowerCase()]">
                {{ formatType(product.itemType) }}
              </span>
            </td>
            <td>{{ product.itemCategory?.name || '-' }}</td>
            <td class="text-right font-mono">{{ formatCurrency(product.unitPrice) }}</td>
            <td class="text-right">
              <span :class="{'stock-low': (product.quantity || 0) <= 5, 'stock-out': (product.quantity || 0) === 0}">
                {{ product.quantity || 0 }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-else-if="!loading" class="empty-state">
        <Package class="empty-icon" />
        <p>Tidak ada produk yang ditemukan.</p>
      </div>

      <div v-if="loading" class="loading-overlay">
        <div class="loader"></div>
        <p>Mengambil data produk...</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { RefreshCw, AlertCircle, Package, X, Download } from 'lucide-vue-next';
import { fetchAllProducts, type AccurateProduct } from '../utils/accurate';
import { downloadAsExcel } from '../utils/excel';

const products = ref<AccurateProduct[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const selectedType = ref('');
const selectedSeries = ref<string[]>([]);
const seriesInput = ref('');

const filteredProducts = computed(() => {
  return products.value.filter(p => {
    // 1. Exclude UNKNOWN (case insensitive)
    if (p.name.toUpperCase().includes('UNKNOWN') || p.no.toUpperCase().includes('UNKNOWN')) {
      return false;
    }

    // 2. Type Filter
    const matchesType = !selectedType.value || p.itemType === selectedType.value;

    // 4. Series Filter (Tags) - Strict Code Match: {Digit}{Tag}
    // "3VJ..." matches input "VJ" (regex: /^\d(VJ)/)
    let matchesSeries = true;
    if (selectedSeries.value.length > 0) {
      matchesSeries = selectedSeries.value.some(tag => {
        // Create regex to match: Start of string -> Any Digit -> Key/Tag -> Boundary
        // Example: Tag 'VJ' -> Regex /^\dVJ/i
        // Matches "3VJ10" but NOT "VJ10" or "ABC3VJ"
        try {
            const regex = new RegExp(`^\\d${tag}`, 'i');
            return regex.test(p.no);
        } catch (e) {
            return false;
        }
      });
    }

    return matchesType && matchesSeries;
  });
});

const totalStock = computed(() => {
  return filteredProducts.value.reduce((sum, p) => sum + (p.quantity || 0), 0);
});

const addSeriesTag = () => {
  const val = seriesInput.value.trim();
  if (val && !selectedSeries.value.includes(val)) {
    selectedSeries.value.push(val);
  }
  seriesInput.value = '';
};

const removeSeriesTag = (tag: string) => {
  selectedSeries.value = selectedSeries.value.filter(t => t !== tag);
};

const exportData = () => {
    const dataToExport = filteredProducts.value.map(p => ({
        'No Barang': p.no,
        'Nama Barang': p.name,
        'Tipe': p.itemType,
        'Nominal Harga': p.unitPrice || 0,
        'Jumlah Stock': p.quantity || 0,
        'Kategori': p.itemCategory?.name || '-'
    }));
    downloadAsExcel(dataToExport, 'data-produk-sinova');
};

const formatCurrency = (val?: number) => {
  if (val === undefined || val === null) return '-';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);
};

const formatType = (type: string) => {
  const map: Record<string, string> = {
    'INVENTORY': 'Persediaan',
    'NON_INVENTORY': 'Non Persediaan',
    'SERVICE': 'Jasa',
    'GROUP': 'Grup'
  };
  return map[type] || type;
};

const refreshData = async () => {
  loading.value = true;
  error.value = null;
  try {
    products.value = await fetchAllProducts();
  } catch (err: any) {
    console.error('Fetch error:', err);
    error.value = err.message || 'Gagal mengambil data dari Accurate.';
  } finally {
    loading.value = false;
  }
};

const handleFilter = () => {
  // Computed property handles filtering
};

onMounted(() => {
  refreshData();
});
</script>

<style scoped>
/* ... existing styles ... */
.tag-input-container {
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  background: white;
  padding: 4px 8px;
  min-height: 42px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tag-input {
  border: none;
  outline: none;
  flex: 1;
  min-width: 120px;
  padding: 4px;
  font-size: 0.95rem;
}

.tag-chip {
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 6px;
}

.tag-chip button {
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: flex;
  color: #6b7280;
}

.tag-chip button:hover {
  color: #ef4444;
}

/* Rest of styles matches original */
.product-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.header-section {
  margin-bottom: 2rem;
}

.header-section h1 {
  font-size: 2.2rem;
  font-weight: 800;
  color: #c81e1e;
  margin-bottom: 0.5rem;
}

.header-section p {
  color: #666;
  font-size: 1.1rem;
}

.filter-card {
  background: white;
  padding: 1.5rem;
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  align-items: flex-end;
  margin-bottom: 2rem;
  border-left: 5px solid #c81e1e;
}

.search-box {
  flex: 1;
  min-width: 300px;
  position: relative;
}

.search-box .icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #999;
  width: 20px;
}

.search-box input {
  width: 100%;
  padding: 12px 12px 12px 42px;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  font-size: 1rem;
  transition: all 0.3s;
}

.search-box input:focus {
  border-color: #c81e1e;
  outline: none;
  box-shadow: 0 0 0 3px rgba(200, 30, 30, 0.1);
}

.filter-group {
  display: flex;
  gap: 1rem;
}

.filter-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-item label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #555;
}

.filter-item select {
  padding: 11px 16px;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  background: white;
  min-width: 180px;
  cursor: pointer;
}

.refresh-btn {
  background: #c81e1e;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition: all 0.3s;
}

.refresh-btn:hover:not(:disabled) {
  background: #a11717;
  transform: translateY(-2px);
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.error-banner {
  background: #fef2f2;
  border: 1px solid #fee2e2;
  color: #991b1b;
  padding: 1rem;
  border-radius: 10px;
  margin-bottom: 2rem;
  display: flex;
  align-items: center;
  gap: 12px;
}

.table-wrapper {
  background: white;
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  position: relative;
  min-height: 400px;
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

thead {
  background: #f9fafb;
  border-bottom: 1px solid #eee;
}

th {
  padding: 1.25rem 1.5rem;
  font-weight: 700;
  color: #374151;
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

tbody tr {
  border-bottom: 1px solid #f3f4f6;
  transition: background 0.2s;
}

tbody tr:hover {
  background: #fffafa;
}

td {
  padding: 1.25rem 1.5rem;
  color: #4b5563;
  vertical-align: middle;
}

.code-col {
  font-family: monospace;
  font-weight: 600;
  color: #c81e1e;
}

.name-col {
  font-weight: 700;
  color: #111827;
}

.text-right {
  text-align: right;
}

.font-mono {
  font-family: monospace;
}

.type-badge {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #eee;
  color: #666;
}

.type-badge.inventory {
  background: #e0f2fe;
  color: #0369a1;
}

.type-badge.service {
  background: #f0fdf4;
  color: #15803d;
}

.type-badge.non_inventory {
  background: #fff7ed;
  color: #c2410c;
}

.stock-low {
  color: #d97706;
  font-weight: 700;
}

.stock-out {
  color: #dc2626;
  font-weight: 700;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5rem 0;
  color: #9ca3af;
}

.empty-icon {
  width: 64px;
  height: 64px;
  margin-bottom: 1rem;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.8);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 10;
}

.loader {
  border: 4px solid #f3f3f3;
  border-top: 4px solid #c81e1e;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@media (max-width: 768px) {
  .filter-card {
    flex-direction: column;
    align-items: stretch;
  }
  
  .filter-group {
    flex-direction: column;
  }
  
  .table-wrapper {
    overflow-x: auto;
  }

  .action-group {
    width: 100%;
    margin-left: 0;
    justify-content: space-between;
    margin-top: 1rem;
    display: flex;
    align-items: center;
  }
}

.action-group {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-left: auto;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s;
  background: #c81e1e;
  color: white;
  border: none;
}

.action-btn:hover {
  background: #b91c1c;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.action-btn.outline {
  background: white;
  color: #374151;
  border: 1px solid #e5e7eb;
}

.action-btn.outline:hover {
  background: #f9fafb;
  border-color: #d1d5db;
}

.count-badge {
  background: #f3f4f6;
  padding: 8px 16px;
  border-radius: 10px;
  font-weight: 600;
  color: #374151;
  font-size: 0.9rem;
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 6px;
}

.count-val {
  font-weight: 800;
  color: #111827;
}

.separator {
  color: #d1d5db;
  margin: 0 4px;
}
</style>
