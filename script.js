import { createClient } from "@supabase/supabase-js";

const BUCKET_NAMES = [
  "bucket-akademik",
  "bucket-dosen",
  "bucket-materi",
  "bucket-administrasi",
  "bucket-arsip"
];

const DEFAULT_FOLDERS = {
  "bucket-akademik": ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
  "bucket-dosen": ["Data_Dosen", "RPS", "Materi_Pengajaran"],
  "bucket-materi": ["Materi_Kuliah", "Modul", "Presentasi"],
  "bucket-administrasi": ["Surat_Menyurat", "Dokumen_Administrasi", "Laporan"],
  "bucket-arsip": ["Arsip_Akademik", "Arsip_Mahasiswa", "Arsip_Dosen"]
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

let activeBucketId = BUCKET_NAMES[0];
let activeFolderName = null;
let isAdministrator = false;
let buckets = BUCKET_NAMES.map(id => ({ id, folders: [], files: [] }));

const bucketList = document.querySelector("#bucketList");
const bucketTotal = document.querySelector("#bucketTotal");
const activeBucketTitle = document.querySelector("#activeBucketTitle");
const searchInput = document.querySelector("#searchInput");
const searchMessage = document.querySelector("#searchMessage");
const folderGrid = document.querySelector("#folderGrid");
const fileGrid = document.querySelector("#fileGrid");
const folderMessage = document.querySelector("#folderMessage");
const fileDropArea = document.querySelector("#fileDropArea");
const nameDialog = document.querySelector("#nameDialog");
const nameForm = document.querySelector("#nameForm");
const nameInput = document.querySelector("#nameInput");
const dialogTitle = document.querySelector("#dialogTitle");
const toast = document.querySelector("#toast");
const authDialog = document.querySelector("#authDialog");
const authButton = document.querySelector("#authButton");

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.style.background = isError ? "#a33d42" : "#263238";
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function getType(name) {
  return name.includes(".") ? name.split(".").pop().toLowerCase() : "file";
}

function requireConfiguration() {
  if (supabase) return true;
  showToast("Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.", true);
  return false;
}

async function requireAdministrator() {
  if (!requireConfiguration()) return false;
  if (!isAdministrator) {
    authDialog.showModal();
    showToast("Login administrator diperlukan untuk mengubah data.", true);
    return false;
  }
  return true;
}

async function listRecursive(bucketId, folderPrefix = "") {
  const items = [];

  async function walk(prefix) {
    const { data, error } = await supabase.storage.from(bucketId).list(prefix, {
      limit: 1000,
      sortBy: { column: "name", order: "asc" }
    });
    if (error) throw error;

    for (const item of data || []) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id) {
        if (item.name !== ".folder-placeholder") {
          items.push({
            id: item.id,
            name: item.name,
            path: fullPath,
            size: item.metadata?.size || 0,
            updatedAt: item.updated_at || item.created_at || ""
          });
        }
      } else if (item.name !== ".folder-placeholder") {
        await walk(fullPath);
      }
    }
  }

  await walk(folderPrefix);
  return items;
}

async function listFolders(bucketId) {
  const folders = new Set(DEFAULT_FOLDERS[bucketId] || []);
  const { data, error } = await supabase.storage.from(bucketId).list("", {
    limit: 1000,
    sortBy: { column: "name", order: "asc" }
  });
  if (error) throw error;

  for (const item of data || []) {
    if (!item.id && item.name) folders.add(item.name);
  }
  return [...folders].map(name => ({ id: `${bucketId}-${name}`, name }));
}

async function loadBuckets() {
  if (!requireConfiguration()) {
    render();
    return;
  }

  try {
    const loaded = [];
    for (const bucketId of BUCKET_NAMES) {
      const { error: rootError } = await supabase.storage.from(bucketId).list("", {
        limit: 1
      });
      if (rootError) {
        if (rootError.message.toLowerCase().includes("bucket") ||
            rootError.message.toLowerCase().includes("not found")) {
          loaded.push({ id: bucketId, folders: [], files: [], missing: true });
          continue;
        }
        throw rootError;
      }
      const exists = true;
      if (!exists) {
        loaded.push({ id: bucketId, folders: [], files: [], missing: true });
        continue;
      }
      const [folders, files] = await Promise.all([
        listFolders(bucketId),
        listRecursive(bucketId)
      ]);
      loaded.push({ id: bucketId, folders, files, missing: false });
    }

    buckets = loaded;
    render();
  } catch (error) {
    showToast(error.message || "Gagal mengambil data Supabase.", true);
  }
}

function getActiveBucket() {
  return buckets.find(bucket => bucket.id === activeBucketId);
}

function render() {
  bucketList.innerHTML = buckets.map(bucket => `
    <button class="bucket-item ${bucket.id === activeBucketId ? "active" : ""}" data-bucket-id="${bucket.id}">
      <span>${escapeHtml(bucket.id)}</span>
      <span class="bucket-count">${bucket.files.length}</span>
    </button>
  `).join("");

  const totalBytes = buckets.reduce((total, bucket) =>
    total + bucket.files.reduce((sum, file) => sum + (file.size || 0), 0), 0);
  bucketTotal.textContent = `Total terpakai: ${formatBytes(totalBytes)} dari ${buckets.length} bucket`;

  const bucket = getActiveBucket();
  if (!bucket) return;
  activeBucketTitle.textContent = bucket.id;
  searchMessage.textContent = activeFolderName
    ? `Sertakan file ke sini untuk mengunggah ke ${bucket.id}/${activeFolderName}`
    : `Sertakan file ke sini untuk mengunggah ke ${bucket.id}/`;

  const query = searchInput.value.trim().toLowerCase();
  const visibleFolders = bucket.folders.filter(folder =>
    !query || folder.name.toLowerCase().includes(query));
  const visibleFiles = bucket.files.filter(file => {
    const relativePath = file.path.includes("/") ? file.path.slice(file.path.indexOf("/") + 1) : file.path;
    const matchesQuery = !query || file.name.toLowerCase().includes(query);
    const matchesFolder = !activeFolderName || file.path.startsWith(`${activeFolderName}/`);
    return matchesQuery && matchesFolder && (!query || relativePath);
  });

  folderGrid.innerHTML = visibleFolders.map(folder => `
    <article class="folder-card" data-folder-name="${escapeHtml(folder.name)}">
      <div class="folder-icon" aria-hidden="true"></div>
      <div class="card-copy">
        <strong>${escapeHtml(folder.name)}</strong>
        <small>${bucket.files.filter(file => file.path.startsWith(`${folder.name}/`)).length} file</small>
      </div>
      <button class="card-delete" data-delete-folder="${escapeHtml(folder.name)}" aria-label="Hapus folder">×</button>
    </article>
  `).join("");

  fileGrid.innerHTML = visibleFiles.map(file => `
    <article class="file-card" data-file-path="${escapeHtml(file.path)}">
      <button class="file-open" data-open-file="${escapeHtml(file.path)}" aria-label="Buka ${escapeHtml(file.name)}">
        <span class="file-icon">${escapeHtml(getType(file.name))}</span>
        <span class="card-copy">
          <strong>${escapeHtml(file.name)}</strong>
          <small>${formatBytes(file.size)}</small>
        </span>
      </button>
      <button class="card-delete" data-delete-file="${escapeHtml(file.path)}" aria-label="Hapus file">×</button>
    </article>
  `).join("");

  folderMessage.textContent = bucket.missing
    ? "Bucket belum dibuat di Supabase. Jalankan SQL setup pada project Supabase."
    : (visibleFolders.length === 0 && visibleFiles.length === 0
      ? (query ? "Tidak ada file atau folder yang cocok." : "Folder ini kosong. Unggah file atau buat folder baru.")
      : "");
}

bucketList.addEventListener("click", event => {
  const button = event.target.closest("[data-bucket-id]");
  if (!button) return;
  activeBucketId = button.dataset.bucketId;
  activeFolderName = null;
  searchInput.value = "";
  render();
});

document.querySelector("#refreshButton").addEventListener("click", loadBuckets);
searchInput.addEventListener("input", render);

folderGrid.addEventListener("click", async event => {
  const deleteButton = event.target.closest("[data-delete-folder]");
  if (deleteButton) {
    if (!await requireAdministrator()) return;
    const folderName = deleteButton.dataset.deleteFolder;
    const files = await listRecursive(activeBucketId, folderName);
    if (files.length > 0) {
      showToast("Folder tidak kosong. Hapus seluruh file terlebih dahulu.", true);
      return;
    }
    if (!window.confirm(`Hapus folder "${folderName}"? Folder harus kosong.`)) return;
    const { error } = await supabase.storage
      .from(activeBucketId)
      .remove([`${folderName}/.folder-placeholder`]);
    if (error) {
      showToast(error.message, true);
      return;
    }
    showToast(`Folder "${folderName}" berhasil dihapus`);
    await loadBuckets();
    return;
  }

  const card = event.target.closest("[data-folder-name]");
  if (!card) return;
  activeFolderName = card.dataset.folderName;
  searchInput.value = "";
  render();
});

fileGrid.addEventListener("click", async event => {
  const openButton = event.target.closest("[data-open-file]");
  if (openButton) {
    const path = openButton.dataset.openFile;
    const { data } = supabase.storage.from(activeBucketId).getPublicUrl(path);
    if (data?.publicUrl) window.open(data.publicUrl, "_blank", "noopener");
    return;
  }

  const deleteButton = event.target.closest("[data-delete-file]");
  if (!deleteButton) return;
  if (!await requireAdministrator()) return;
  if (!window.confirm(`Hapus file "${deleteButton.dataset.deleteFile}"?`)) return;

  const { error } = await supabase.storage
    .from(activeBucketId)
    .remove([deleteButton.dataset.deleteFile]);
  if (error) {
    showToast(error.message, true);
    return;
  }
  showToast("File berhasil dihapus");
  await loadBuckets();
});

document.querySelector("#newFolderButton").addEventListener("click", () => {
  requireAdministrator().then(allowed => {
    if (!allowed) return;
    nameDialog.dataset.mode = "folder";
    nameInput.value = "";
    dialogTitle.textContent = "Buat Folder";
    nameInput.placeholder = "Nama folder...";
    nameDialog.showModal();
  });
});

document.querySelector("#cancelDialog").addEventListener("click", () => nameDialog.close());

nameForm.addEventListener("submit", async event => {
  event.preventDefault();
  const name = nameInput.value.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!name) return;
  if (!await requireAdministrator()) return;

  const { error } = await supabase.storage
    .from(activeBucketId)
    .upload(`${name}/.folder-placeholder`, new Blob([""], { type: "text/plain" }), {
      upsert: false
    });
  if (error) {
    showToast(error.message, true);
    return;
  }
  nameDialog.close();
  showToast(`Folder "${name}" berhasil dibuat`);
  await loadBuckets();
});

document.querySelector("#uploadButton").addEventListener("click", async () => {
  if (await requireAdministrator()) {
    document.querySelector("#fileInput").click();
  }
});

document.querySelector("#fileInput").addEventListener("change", event => {
  uploadFiles([...event.target.files]);
  event.target.value = "";
});

async function uploadFiles(selectedFiles) {
  if (!await requireAdministrator()) return;
  if (!selectedFiles.length) return;

  const allowed = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg"];
  const maxSize = 20 * 1024 * 1024;
  let successCount = 0;

  for (const file of selectedFiles) {
    const extension = getType(file.name);
    if (!allowed.includes(extension)) {
      showToast(`Format ${file.name} tidak didukung.`, true);
      continue;
    }
    if (file.size > maxSize) {
      showToast(`Ukuran ${file.name} melebihi 20 MB.`, true);
      continue;
    }

    const folder = activeFolderName || "Umum";
    const path = `${folder}/${file.name}`;
    const { error } = await supabase.storage
      .from(activeBucketId)
      .upload(path, file, { upsert: false, contentType: file.type });
    if (error) {
      showToast(`Gagal unggah ${file.name}: ${error.message}`, true);
      continue;
    }
    successCount++;
  }

  if (successCount) showToast(`${successCount} file berhasil diunggah`);
  await loadBuckets();
}

["dragenter", "dragover"].forEach(eventName => {
  fileDropArea.addEventListener(eventName, event => {
    event.preventDefault();
    fileDropArea.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach(eventName => {
  fileDropArea.addEventListener(eventName, event => {
    event.preventDefault();
    fileDropArea.classList.remove("dragover");
  });
});

fileDropArea.addEventListener("drop", event => uploadFiles([...event.dataTransfer.files]));

document.querySelector("#deleteBucketButton").addEventListener("click", async () => {
  if (!await requireAdministrator()) return;
  if (!BUCKET_NAMES.includes(activeBucketId)) return;
  if (!window.confirm(`Hapus bucket "${activeBucketId}" beserta seluruh isinya? Tindakan ini tidak dapat dibatalkan.`)) return;

  try {
    const response = await fetch("/api/delete-bucket", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ""}`
      },
      body: JSON.stringify({ bucketName: activeBucketId })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Gagal menghapus bucket");
    showToast(`Bucket "${activeBucketId}" berhasil dihapus`);
    activeFolderName = null;
    await loadBuckets();
  } catch (error) {
    showToast(error.message, true);
  }
});

authButton.addEventListener("click", async () => {
  if (isAdministrator) {
    await supabase.auth.signOut();
    isAdministrator = false;
    authButton.textContent = "Masuk administrator";
    showToast("Berhasil keluar");
  } else {
    authDialog.showModal();
  }
});

document.querySelector("#cancelAuth").addEventListener("click", () => authDialog.close());

document.querySelector("#authForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!requireConfiguration()) return;
  const email = document.querySelector("#authEmail").value.trim();
  const password = document.querySelector("#authPassword").value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    showToast(error.message, true);
    return;
  }
  isAdministrator = Boolean(data.session);
  authButton.textContent = "Keluar administrator";
  authDialog.close();
  showToast("Login administrator berhasil");
});

async function initializeAuth() {
  if (!supabase) {
    render();
    return;
  }
  const { data } = await supabase.auth.getSession();
  isAdministrator = Boolean(data.session);
  authButton.textContent = isAdministrator ? "Keluar administrator" : "Masuk administrator";
  supabase.auth.onAuthStateChange((_event, session) => {
    isAdministrator = Boolean(session);
    authButton.textContent = isAdministrator ? "Keluar administrator" : "Masuk administrator";
  });
  await loadBuckets();
}

initializeAuth();
