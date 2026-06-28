document.addEventListener('DOMContentLoaded', () => {
    const mainView = document.getElementById('main-view');
    const viewTitle = document.getElementById('view-title');
    const navItems = document.querySelectorAll('.nav-item');
    
    // Modal elements
    const equipmentModal = document.getElementById('equipment-modal');
    const addEquipmentBtn = document.getElementById('add-equipment-btn');
    const closeModals = document.querySelectorAll('.close-modal');
    const equipmentForm = document.getElementById('equipment-form');

    let editingEquipmentId = null;
    let currentViewMode = 'grid'; 
    let searchQueryText = '';
    let sortColumn = 'name';
    let sortDirection = 'asc';

    let currentLoans = [];
    let currentSettings = [];
    let loansSearchQueryText = '';
    let loansSortColumn = 'loan_date';
    let loansSortDirection = 'desc';

    // Initialize
    loadEquipmentsView();

    // Export buttons
    const exportPdfBtn = document.getElementById('export-pdf-btn');
    const exportExcelBtn = document.getElementById('export-excel-btn');

    exportPdfBtn.addEventListener('click', () => {
        window.open(`${API_URL}/export/pdf`, '_blank');
    });

    exportExcelBtn.addEventListener('click', () => {
        window.open(`${API_URL}/export/excel`, '_blank');
    });

    // Navigation
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            const view = item.dataset.view;
            if (view === 'equipment') {
                viewTitle.textContent = 'Mon Matériel';
                loadEquipmentsView();
            } else if (view === 'loans') {
                viewTitle.textContent = 'Prêts';
                if (typeof loadLoansView === 'function') {
                    loadLoansView();
                }
            } else if (view === 'settings') {
                viewTitle.textContent = 'Paramètres';
                if (typeof loadSettingsView === 'function') {
                    loadSettingsView();
                }
            }
        });
    });

    let currentTags = [];
    let currentEquipments = [];

    const equipmentModalTitle = document.getElementById('equipment-modal-title');

    // Modals
    addEquipmentBtn.addEventListener('click', async () => {
        editingEquipmentId = null;
        equipmentModalTitle.textContent = 'Ajouter du Matériel';
        equipmentForm.reset();
        document.getElementById('eq-quantity').value = 1;
        document.getElementById('eq-media-container').style.display = 'none';
        await loadTagsForModal([]);
        equipmentModal.classList.add('active');
    });

    closeModals.forEach(btn => {
        btn.addEventListener('click', () => {
            equipmentModal.classList.remove('active');
            equipmentForm.reset();
            editingEquipmentId = null;
        });
    });

    // Form Submission
    equipmentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('eq-name').value;
        const brand = document.getElementById('eq-brand').value;
        const quantity = parseInt(document.getElementById('eq-quantity').value) || 1;
        const description = document.getElementById('eq-desc').value;
        
        const selectedTags = [];
        document.querySelectorAll('input[name="tags"]:checked').forEach(cb => {
            selectedTags.push(parseInt(cb.value));
        });

        const newEq = {
            name,
            brand,
            quantity,
            description,
            tag_ids: selectedTags
        };

        if (editingEquipmentId) {
            await ApiService.updateEquipment(editingEquipmentId, newEq);
        } else {
            await ApiService.createEquipment(newEq);
        }
        
        equipmentModal.classList.remove('active');
        equipmentForm.reset();
        loadEquipmentsView();
    });

    // Loan Modal Logic
    const loanModal = document.getElementById('loan-modal');
    const closeLoanModals = document.querySelectorAll('.close-loan-modal');
    const loanForm = document.getElementById('loan-form');
    let loanEqId = null;

    const loanDetailsModal = document.getElementById('loan-details-modal');
    const closeLoanDetailsModals = document.querySelectorAll('.close-loan-details-modal');
    closeLoanDetailsModals.forEach(btn => {
        btn.addEventListener('click', () => {
            loanDetailsModal.style.display = 'none';
        });
    });

    const loanQuantityInput = document.getElementById('loan-quantity');
    if (loanQuantityInput) {
        loanQuantityInput.addEventListener('input', () => {
            const maxVal = parseInt(loanQuantityInput.max) || 0;
            const val = parseInt(loanQuantityInput.value) || 0;
            if (val > maxVal) {
                loanQuantityInput.setCustomValidity(`Il n'y a pas ${val} matériels de disponible mais seulement ${maxVal}`);
            } else {
                loanQuantityInput.setCustomValidity('');
            }
        });
    }

    closeLoanModals.forEach(btn => {
        btn.addEventListener('click', () => {
            loanModal.classList.remove('active');
            loanForm.reset();
            if (loanQuantityInput) loanQuantityInput.setCustomValidity('');
        });
    });

    window.openLoanModal = (eqId) => {
        loanEqId = eqId;
        const eq = currentEquipments.find(e => e.id === eqId);
        if (!eq) return;

        // Set title
        document.getElementById('loan-modal-title').textContent = `Prêter le matériel : ${eq.name}`;

        // Calculate available qty
        const activeLoans = eq.loans ? eq.loans.filter(l => !l.return_date) : [];
        const activeLoansQty = activeLoans.reduce((sum, l) => sum + (l.quantity || 1), 0);
        const availableQty = eq.quantity - activeLoansQty;

        const quantityInput = document.getElementById('loan-quantity');
        if (quantityInput) {
            quantityInput.value = 1;
            quantityInput.max = availableQty;
            quantityInput.setCustomValidity('');
        }
        
        // Pre-fill dates
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        document.getElementById('loan-date').value = todayStr;
        
        const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
        const nextWeekStr = nextWeek.toISOString().split('T')[0];
        document.getElementById('loan-expected-return').value = nextWeekStr;
        
        loanModal.classList.add('active');
    };

    loanForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const borrower_name = document.getElementById('loan-borrower').value;
        const borrower_phone = document.getElementById('loan-phone').value;
        const borrower_details = document.getElementById('loan-details').value;
        const loan_date = document.getElementById('loan-date').value;
        const expected_return_date = document.getElementById('loan-expected-return').value;
        const initial_condition = document.getElementById('loan-condition').value;
        const initial_comments = document.getElementById('loan-comments').value;
        const quantity = parseInt(document.getElementById('loan-quantity').value) || 1;
        const photoInput = document.getElementById('loan-photos');
        
        try {
            const response = await ApiService.createLoan({
                equipment_id: loanEqId,
                borrower_name,
                borrower_phone,
                borrower_details,
                loan_date,
                expected_return_date,
                initial_condition,
                initial_comments,
                quantity
            });
            
            if (response && response.detail) {
                alert(response.detail);
                return;
            }

            if (photoInput && photoInput.files.length > 0) {
                const uploadPromises = Array.from(photoInput.files).map(file => 
                    ApiService.uploadPhoto(response.equipment_id, file, response.id, 'loan_start')
                );
                await Promise.all(uploadPromises);
            }
            
            loanModal.classList.remove('active');
            loanForm.reset();
            if (viewTitle.textContent === 'Prêts') {
                loadLoansView();
            } else {
                loadEquipmentsView();
            }
        } catch(err) {
            console.error(err);
            alert("Erreur lors de la création du prêt.");
        }
    });

    // Return Modal Logic
    const returnModal = document.getElementById('return-modal');
    const closeReturnModals = document.querySelectorAll('.close-return-modal');
    const returnForm = document.getElementById('return-form');
    let returnLoanId = null;

    closeReturnModals.forEach(btn => {
        btn.addEventListener('click', () => {
            returnModal.classList.remove('active');
            returnForm.reset();
        });
    });

    window.returnLoan = async (loanId) => {
        returnLoanId = loanId;
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('return-date').value = today;
        returnModal.classList.add('active');
    };

    returnForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const return_date = document.getElementById('return-date').value;
        const return_condition = document.getElementById('return-condition').value;
        const return_comments = document.getElementById('return-comments').value;
        const photoInput = document.getElementById('return-photos');

        try {
            const response = await ApiService.returnLoan(returnLoanId, {
                return_date,
                return_condition,
                return_comments
            });

            if (photoInput && photoInput.files.length > 0) {
                const uploadPromises = Array.from(photoInput.files).map(file => 
                    ApiService.uploadPhoto(response.equipment_id, file, response.id, 'loan_end')
                );
                await Promise.all(uploadPromises);
            }

            returnModal.classList.remove('active');
            returnForm.reset();
            loadLoansView();
        } catch(e) {
            console.error(e);
            alert('Erreur lors du retour du matériel');
        }
    });

    async function loadTagsForModal(selectedIds = []) {
        const container = document.getElementById('eq-tags-container');
        currentTags = await ApiService.getTags();
        
        if (currentTags.length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary); font-size: 0.9rem;">Aucun tag disponible. (Ajouter une gestion de tags plus tard)</p>';
            return;
        }

        container.innerHTML = currentTags.map(tag => `
            <label class="tag-checkbox-label" style="display: inline-flex; align-items: center; margin: 4px; cursor: pointer; color: ${tag.color};">
                <input type="checkbox" name="tags" value="${tag.id}" ${selectedIds.includes(tag.id) ? 'checked' : ''}>
                <span class="tag" style="background-color: ${tag.color}40;">${tag.name}</span>
            </label>
        `).join('');
    }

    window.openEditModal = async (eqId) => {
        const eq = currentEquipments.find(e => e.id === eqId);
        if (!eq) return;

        editingEquipmentId = eqId;
        equipmentModalTitle.textContent = 'Editer le Matériel';
        document.getElementById('eq-name').value = eq.name;
        document.getElementById('eq-brand').value = eq.brand || '';
        document.getElementById('eq-quantity').value = eq.quantity || 1;
        document.getElementById('eq-desc').value = eq.description || '';
        
        const selectedTagIds = eq.tags ? eq.tags.map(t => t.id) : [];
        await loadTagsForModal(selectedTagIds);
        
        // Load Media
        const mediaContainer = document.getElementById('eq-media-container');
        const photosList = document.getElementById('eq-photos-list');
        const docsList = document.getElementById('eq-docs-list');
        
        mediaContainer.style.display = 'block';
        
        // Render photos
        const photosHeader = document.getElementById('eq-photos-header');
        photosHeader.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <h4 style="color: var(--accent); margin:0;">Photos attachées</h4>
                <div style="display:flex; gap:4px;">
                    <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="openSearchPhoto(${eq.id}, '${eq.name.replace(/'/g, "\\'")}', '${(eq.brand || '').replace(/'/g, "\\'")}')">➕ Chercher</button>
                    <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('photo-upload-${eq.id}').click()">📁 Fichier</button>
                    <input type="file" id="photo-upload-${eq.id}" style="display:none" accept="image/*" multiple onchange="uploadLocalPhoto(event, ${eq.id})">
                </div>
            </div>
        `;

        const prodPhotos = (eq.photos || []).filter(p => !p.loan_id || p.photo_type === 'equipment');
        if (prodPhotos.length > 0) {
            const sortedPhotos = [...prodPhotos].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
            photosList.innerHTML = sortedPhotos.map((p, index) => `
                <div style="position: relative; width: 80px; height: 80px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border);">
                    <img src="${API_URL.replace('/api', '')}${p.url}" style="width: 100%; height: 100%; object-fit: cover;">
                    <button type="button" onclick="deleteEquipmentPhoto(${p.id}, ${eq.id})" style="position: absolute; top: 4px; right: 4px; background: rgba(239,68,68,0.9); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; font-size: 10px; cursor: pointer; z-index: 99;">X</button>
                    <div style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.6); display: flex; justify-content: space-between;">
                        <button type="button" onclick="movePhoto(${eq.id}, ${p.id}, -1)" ${index === 0 ? 'disabled style="opacity:0.3;"' : 'style="cursor:pointer;"'} class="btn btn-secondary" style="padding: 2px 4px; font-size: 10px; border-radius: 0; border: none; background: transparent; color: white;">◀</button>
                        <button type="button" onclick="movePhoto(${eq.id}, ${p.id}, 1)" ${index === sortedPhotos.length - 1 ? 'disabled style="opacity:0.3;"' : 'style="cursor:pointer;"'} class="btn btn-secondary" style="padding: 2px 4px; font-size: 10px; border-radius: 0; border: none; background: transparent; color: white;">▶</button>
                    </div>
                </div>
            `).join('');
        } else {
            photosList.innerHTML = '<span style="font-size: 0.85rem; color: var(--text-secondary);">Aucune photo attachée.</span>';
        }

        // Render documents
        const docsHeader = document.getElementById('eq-docs-header');
        docsHeader.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <h4 style="color: var(--accent); margin:0;">Documents</h4>
            </div>
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:12px;">
                <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="openSearchManual(${eq.id}, '${eq.name.replace(/'/g, "\\'")}', '${(eq.brand || '').replace(/'/g, "\\'")}', 'manual')">➕ Chercher Manuel</button>
                <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('manual-upload-${eq.id}').click()">📁 Fichier Manuel</button>
                <input type="file" id="manual-upload-${eq.id}" style="display:none" accept=".pdf" multiple onchange="uploadLocalDocument(event, ${eq.id}, 'manual')">
                
                <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="openSearchManual(${eq.id}, '${eq.name.replace(/'/g, "\\'")}', '${(eq.brand || '').replace(/'/g, "\\'")}', 'specs')">➕ Chercher Brochure</button>
                <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('specs-upload-${eq.id}').click()">📁 Fichier Brochure</button>
                <input type="file" id="specs-upload-${eq.id}" style="display:none" accept=".pdf" multiple onchange="uploadLocalDocument(event, ${eq.id}, 'specs')">
            </div>
        `;

        if (eq.documents && eq.documents.length > 0) {
            const sortedDocs = [...eq.documents].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
            docsList.innerHTML = sortedDocs.map((d, index) => {
                const badge = d.doc_type === 'manual' 
                    ? '<span style="background: #8b5cf6; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; margin-right: 8px; font-weight: 600;">Manuel</span>'
                    : '<span style="background: var(--accent); color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; margin-right: 8px; font-weight: 600;">Brochure</span>';
                
                return `
                <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.05); padding: 8px 12px; border-radius: 6px; font-size: 0.85rem; margin-bottom: 4px;">
                    <a href="${API_URL.replace('/api', '')}${d.path}" target="_blank" style="flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 12px; display: flex; align-items: center; color: var(--text-primary); text-decoration: none; cursor: pointer;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
                        ${badge} 📄 ${d.original_filename || (d.doc_type === 'manual' ? 'Manuel' : 'Brochure')}
                    </a>
                    <div style="display: flex; gap: 4px; flex-shrink: 0;">
                        <button type="button" onclick="moveDocument(${eq.id}, ${d.id}, -1)" ${index === 0 ? 'disabled style="opacity:0.3;"' : 'style="cursor:pointer;"'} class="btn btn-secondary">⬆️</button>
                        <button type="button" onclick="moveDocument(${eq.id}, ${d.id}, 1)" ${index === sortedDocs.length - 1 ? 'disabled style="opacity:0.3;"' : 'style="cursor:pointer;"'} class="btn btn-secondary">⬇️</button>
                        <button type="button" onclick="deleteEquipmentDoc(${d.id}, ${eq.id})" style="background: transparent; border: 1px solid var(--danger); color: var(--danger); border-radius: 4px; padding: 2px 6px; cursor: pointer; margin-left: 8px;">Supprimer</button>
                    </div>
                </div>
            `}).join('');
        } else {
            docsList.innerHTML = '<span style="font-size: 0.85rem; color: var(--text-secondary);">Aucun document attaché.</span>';
        }

        equipmentModal.classList.add('active');
    };

    window.deleteEquipmentPhoto = async (photoId, eqId) => {
        try {
            await ApiService.deletePhoto(photoId);
            await loadEquipmentsView();
            openEditModal(eqId); // reload modal content
        } catch(e) {
            console.error(e);
            alert("Erreur lors de la suppression de la photo.");
        }
    };

    window.deleteEquipmentDoc = async (docId, eqId) => {
        try {
            await ApiService.deleteDocument(docId);
            await loadEquipmentsView();
            openEditModal(eqId); // reload modal content
        } catch(e) {
            console.error(e);
            alert("Erreur lors de la suppression du document.");
        }
    };

    window.moveDocument = async (eqId, docId, direction) => {
        const eq = currentEquipments.find(e => e.id === eqId);
        if (!eq || !eq.documents) return;
        
        const sortedDocs = [...eq.documents].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        const index = sortedDocs.findIndex(d => d.id === docId);
        if (index < 0) return;
        
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= sortedDocs.length) return;
        
        const temp = sortedDocs[index];
        sortedDocs[index] = sortedDocs[targetIndex];
        sortedDocs[targetIndex] = temp;
        
        const updates = sortedDocs.map((d, i) => ({ id: d.id, display_order: i }));
        
        try {
            await ApiService.reorderDocuments(updates);
            await loadEquipmentsView();
            openEditModal(eqId);
        } catch (e) {
            alert("Erreur lors de la réorganisation des documents.");
        }
    };

    window.movePhoto = async (eqId, photoId, direction) => {
        const eq = currentEquipments.find(e => e.id === eqId);
        if (!eq || !eq.photos) return;
        
        const sortedPhotos = [...eq.photos].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        const index = sortedPhotos.findIndex(p => p.id === photoId);
        if (index < 0) return;
        
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= sortedPhotos.length) return;
        
        const temp = sortedPhotos[index];
        sortedPhotos[index] = sortedPhotos[targetIndex];
        sortedPhotos[targetIndex] = temp;
        
        const updates = sortedPhotos.map((p, i) => ({ id: p.id, display_order: i }));
        
        try {
            await ApiService.reorderPhotos(updates);
            await loadEquipmentsView();
            openEditModal(eqId);
        } catch (e) {
            alert("Erreur lors de la réorganisation des photos.");
        }
    };

    window.uploadLocalPhoto = async (event, eqId) => {
        const files = event.target.files;
        if (!files || files.length === 0) return;
        try {
            const uploadPromises = Array.from(files).map(file => ApiService.uploadPhoto(eqId, file));
            await Promise.all(uploadPromises);
            await loadEquipmentsView();
            openEditModal(eqId);
        } catch(e) {
            alert("Erreur lors de l'upload des photos.");
        }
    };

    window.uploadLocalDocument = async (event, eqId, docType) => {
        const files = event.target.files;
        if (!files || files.length === 0) return;
        try {
            const uploadPromises = Array.from(files).map(file => ApiService.uploadDocument(eqId, file, docType));
            await Promise.all(uploadPromises);
            await loadEquipmentsView();
            openEditModal(eqId);
        } catch(e) {
            alert("Erreur lors de l'upload des documents.");
        }
    };

    // Search Modal Elements
    const searchModal = document.getElementById('search-modal');
    const closeSearchModal = document.querySelector('.close-search-modal');
    const searchTitle = document.getElementById('search-modal-title');
    const searchInput = document.getElementById('search-query');
    const searchBtn = document.getElementById('btn-do-search');
    const searchResults = document.getElementById('search-results');

    let currentSearchType = '';
    let currentEqId = null;

    closeSearchModal.addEventListener('click', () => {
        searchModal.classList.remove('active');
        searchResults.innerHTML = '';
    });

    searchBtn.addEventListener('click', async () => {
        const query = searchInput.value;
        if (!query) return;
        
        searchResults.innerHTML = '<p>Recherche en cours...</p>';
        try {
            if (currentSearchType === 'photo') {
                const results = await ApiService.searchPhotos(query);
                renderPhotoResults(results);
            } else if (currentSearchType === 'manual' || currentSearchType === 'specs') {
                const results = await ApiService.searchManuals(query);
                renderManualResults(results);
            }
        } catch(e) {
            searchResults.innerHTML = '<p style="color:var(--danger)">Erreur de recherche.</p>';
        }
    });

    function renderPhotoResults(results) {
        if (!results.length) {
            searchResults.innerHTML = '<p>Aucun résultat.</p>';
            return;
        }
        searchResults.innerHTML = results.map(r => `
            <div style="border:1px solid var(--border); padding:8px; border-radius:8px; cursor:pointer;" onclick="previewPhoto('${(r.image_url || '').replace(/'/g, "\\'")}', '${(r.title || '').replace(/'/g, "\\'")}')">
                <img src="${r.thumbnail || r.image_url}" style="width:100%; height:100px; object-fit:cover; border-radius:4px;">
                <div style="font-size:0.75rem; margin-top:8px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${r.title}</div>
            </div>
        `).join('');
    }

    // Image Preview Modal Elements
    const imagePreviewModal = document.getElementById('image-preview-modal');
    const imagePreviewImg = document.getElementById('image-preview-img');
    const imagePreviewTitle = document.getElementById('image-preview-title');
    const btnSavePreview = document.getElementById('btn-save-preview');
    let currentPreviewUrl = null;

    document.getElementById('close-image-preview').addEventListener('click', () => {
        imagePreviewModal.style.display = 'none';
    });
    document.getElementById('btn-cancel-preview').addEventListener('click', () => {
        imagePreviewModal.style.display = 'none';
    });

    btnSavePreview.addEventListener('click', async () => {
        if (!currentPreviewUrl) return;
        imagePreviewModal.style.display = 'none';
        await savePhoto(currentPreviewUrl);
    });

    window.previewPhoto = (url, title) => {
        currentPreviewUrl = url;
        imagePreviewImg.src = url;
        imagePreviewTitle.textContent = title;
        imagePreviewModal.style.display = 'flex';
    };


    function renderManualResults(results) {
        if (!results.length) {
            searchResults.innerHTML = '<p>Aucun résultat.</p>';
            return;
        }
        searchResults.innerHTML = results.map(r => `
            <div style="border:1px solid var(--border); padding:12px; border-radius:8px; cursor:pointer; grid-column: 1 / -1;" onclick="saveManual('${r.url}')">
                <h4 style="color:var(--accent); margin-bottom:4px;">${r.title}</h4>
                <div style="font-size:0.8rem; color:var(--text-secondary);">${r.url}</div>
                <div style="font-size:0.85rem; margin-top:8px;">${r.body}</div>
            </div>
        `).join('');
    }

    window.savePhoto = async (url) => {
        try {
            searchResults.innerHTML = '<p>Téléchargement et sauvegarde...</p>';
            await ApiService.savePhoto(currentEqId, url);
            searchModal.classList.remove('active');
            await loadEquipmentsView();
            if (editingEquipmentId === currentEqId) {
                openEditModal(currentEqId);
            }
        } catch(e) {
            alert('Erreur lors de la sauvegarde');
        }
    };

    window.saveManual = async (url) => {
        try {
            searchResults.innerHTML = '<p>Téléchargement et sauvegarde...</p>';
            await ApiService.saveDocument(currentEqId, url, currentSearchType);
            searchModal.classList.remove('active');
            await loadEquipmentsView();
            if (editingEquipmentId === currentEqId) {
                openEditModal(currentEqId);
            }
        } catch(e) {
            alert('Erreur lors de la sauvegarde');
        }
    };

    window.openSearchPhoto = (eqId, eqName, eqBrand) => {
        currentEqId = eqId;
        currentSearchType = 'photo';
        const fullQuery = (eqBrand ? eqBrand + ' ' : '') + eqName;
        searchTitle.textContent = 'Chercher une photo pour ' + eqName;
        searchInput.value = fullQuery;
        searchResults.innerHTML = '';
        searchModal.classList.add('active');
    };

    window.openSearchManual = (eqId, eqName, eqBrand, docType) => {
        currentEqId = eqId;
        currentSearchType = docType;
        const fullQuery = (eqBrand ? eqBrand + ' ' : '') + eqName;
        searchTitle.textContent = docType === 'manual' ? 'Chercher un manuel pour ' + eqName : 'Chercher une brochure pour ' + eqName;
        searchInput.value = fullQuery + (docType === 'manual' ? ' manuel pdf' : ' brochure specs pdf');
        searchResults.innerHTML = '';
        searchModal.classList.add('active');
    };

    function getSortIcon(col) {
        if (sortColumn !== col) return '<span style="color:var(--text-secondary); opacity:0.3;">↕</span>';
        return sortDirection === 'asc' ? '↑' : '↓';
    }

    window.toggleSort = (col) => {
        if (sortColumn === col) {
            sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            sortColumn = col;
            sortDirection = 'asc';
        }
        renderEquipments();
    };

    window.setViewMode = (mode) => {
        currentViewMode = mode;
        const btnGrid = document.getElementById('btn-view-grid');
        const btnList = document.getElementById('btn-view-list');
        if (btnGrid && btnList) {
            if (mode === 'grid') {
                btnGrid.classList.add('btn-primary');
                btnGrid.classList.remove('btn-secondary');
                btnList.classList.add('btn-secondary');
                btnList.classList.remove('btn-primary');
            } else {
                btnList.classList.add('btn-primary');
                btnList.classList.remove('btn-secondary');
                btnGrid.classList.add('btn-secondary');
                btnGrid.classList.remove('btn-primary');
            }
        }
        renderEquipments();
    };

    function renderEquipments() {
        const container = document.getElementById('eq-container');
        if (!container) return;

        let filtered = currentEquipments.filter(eq => {
            const term = searchQueryText.toLowerCase();
            if (!term) return true;
            const nameMatch = (eq.name || '').toLowerCase().includes(term);
            const brandMatch = (eq.brand || '').toLowerCase().includes(term);
            const descMatch = (eq.description || '').toLowerCase().includes(term);
            const tagsMatch = eq.tags && eq.tags.some(t => t.name.toLowerCase().includes(term));
            return nameMatch || brandMatch || descMatch || tagsMatch;
        });

        filtered.sort((a, b) => {
            let valA = a[sortColumn] || '';
            let valB = b[sortColumn] || '';
            if (sortColumn === 'tags') {
                valA = a.tags ? a.tags.length : 0;
                valB = b.tags ? b.tags.length : 0;
            } else if (typeof valA === 'string') {
                valA = valA.toLowerCase();
                valB = valB.toLowerCase();
            }
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });

        if (filtered.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; margin-top: 60px; color: var(--text-secondary);">
                    <div style="font-size: 3rem; margin-bottom: 16px;">🎸</div>
                    <h2>Aucun matériel trouvé</h2>
                    <p>Modifiez votre recherche ou ajoutez un nouvel équipement.</p>
                </div>
            `;
            return;
        }

        if (currentViewMode === 'grid') {
            const grid = document.createElement('div');
            grid.className = 'equipment-grid';

            filtered.forEach(eq => {
                const card = document.createElement('div');
                card.className = 'equipment-card';
                
                let imgHtml = '<div style="width:100%; height:180px; background:var(--surface); display:flex; align-items:center; justify-content:center; color:var(--text-secondary);">Sans photo</div>';
                if (eq.photos && eq.photos.length > 0) {
                    const prodPhotos = eq.photos.filter(p => !p.loan_id || p.photo_type === 'equipment');
                    if (prodPhotos.length > 0) {
                        const sortedPhotos = [...prodPhotos].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
                        imgHtml = `<img src="${API_URL.replace('/api','')}${sortedPhotos[0].url}" alt="${eq.name}" style="width:100%; height:180px; object-fit:contain; background: rgba(0,0,0,0.2);">`;
                    }
                }

                let tagsHtml = '';
                if (eq.tags && eq.tags.length > 0) {
                    tagsHtml = `<div class="eq-card-tags">` + eq.tags.map(t => 
                        `<span class="tag" style="background-color: ${t.color}40; border: 1px solid ${t.color}">${t.name}</span>`
                    ).join('') + `</div>`;
                }
                
                const numPhotos = eq.photos ? eq.photos.length : 0;
                const numManuals = eq.documents ? eq.documents.filter(d => d.doc_type === 'manual').length : 0;
                const numSpecs = eq.documents ? eq.documents.filter(d => d.doc_type === 'specs').length : 0;

                let docsHtml = '';
                if (numManuals > 0 || numSpecs > 0) {
                    docsHtml = `<div style="margin-top:12px; font-size:0.8rem; color:var(--text-secondary);">
                        <strong style="color:var(--accent);">Documents:</strong> 
                        ${numManuals} Manuel(s), ${numSpecs} Brochure(s)
                    </div>`;
                }

                let loanStatus = '';
                const activeLoans = eq.loans ? eq.loans.filter(l => !l.return_date) : [];
                const totalQty = eq.quantity || 1;
                const availableQty = totalQty - activeLoans.length;

                if (activeLoans.length > 0) {
                    if (availableQty > 0) {
                        loanStatus = `<div style="margin-top:8px; font-size:0.85rem; color:#f59e0b; font-weight:600;">⚠️ Partiellement prêté (${activeLoans.length}/${totalQty} - ${activeLoans.map(l => l.borrower_name).join(', ')})</div>`;
                    } else {
                        loanStatus = `<div style="margin-top:8px; font-size:0.85rem; color:var(--danger); font-weight:600;">❌ Indisponible (${activeLoans.length}/${totalQty} - ${activeLoans.map(l => l.borrower_name).join(', ')})</div>`;
                    }
                } else {
                    loanStatus = `<div style="margin-top:8px; font-size:0.85rem; color:#10B981; font-weight:600;">✅ En studio (Dispo: ${totalQty}/${totalQty})</div>`;
                }

                card.innerHTML = `
                    ${imgHtml}
                    <div class="eq-card-body">
                        <div class="eq-card-title">${eq.name} ${eq.brand ? '<span style="font-weight:400; color:var(--text-secondary);">(' + eq.brand + ')</span>' : ''}</div>
                        <div class="eq-card-desc">${eq.description || 'Aucune description'}</div>
                        ${tagsHtml}
                        ${docsHtml}
                        ${loanStatus}
                        <div style="margin-top: 16px; display: flex; gap: 8px; flex-wrap: wrap;">
                            <button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" onclick="openEditModal(${eq.id})">✏️ Editer</button>
                            <button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem; ${numPhotos === 0 ? 'opacity:0.4; cursor:not-allowed;' : ''}" onclick="viewEquipmentMedia(${eq.id}, 'photos')" ${numPhotos === 0 ? 'disabled' : ''}>📷 Voir Photos</button>
                            <button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem; ${numManuals === 0 ? 'opacity:0.4; cursor:not-allowed;' : ''}" onclick="viewEquipmentMedia(${eq.id}, 'manual')" ${numManuals === 0 ? 'disabled' : ''}>📄 Voir Manuel</button>
                            <button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem; ${numSpecs === 0 ? 'opacity:0.4; cursor:not-allowed;' : ''}" onclick="viewEquipmentMedia(${eq.id}, 'specs')" ${numSpecs === 0 ? 'disabled' : ''}>📋 Voir Brochure</button>
                            ${availableQty > 0 ? `<button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" onclick="openLoanModal(${eq.id})">🤝 Prêter</button>` : ''}
                        </div>
                    </div>
                `;
                grid.appendChild(card);
            });
            container.innerHTML = '';
            container.appendChild(grid);
        } else {
            // List view
            let html = `
                <div style="overflow-x:auto; background: var(--bg-panel); border: 1px solid var(--border); border-radius: 12px;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid var(--border); background: rgba(0,0,0,0.2);">
                                <th style="padding: 12px; cursor: pointer;" onclick="toggleSort('name')">Nom ${getSortIcon('name')}</th>
                                <th style="padding: 12px; cursor: pointer;" onclick="toggleSort('brand')">Marque ${getSortIcon('brand')}</th>
                                <th style="padding: 12px; cursor: pointer;" onclick="toggleSort('tags')">Tags ${getSortIcon('tags')}</th>
                                <th style="padding: 12px; cursor: pointer;" onclick="toggleSort('description')">Description ${getSortIcon('description')}</th>
                                <th style="padding: 12px;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filtered.map(eq => {
                                let tagsHtml = eq.tags ? eq.tags.map(t => `<span class="tag" style="background-color: ${t.color}40; border: 1px solid ${t.color}; margin-right:4px;">${t.name}</span>`).join('') : '';
                                let activeLoans = eq.loans ? eq.loans.filter(l => !l.return_date) : [];
                                let totalQty = eq.quantity || 1;
                                let availableQty = totalQty - activeLoans.length;
                                let loanBadge = '';
                                if (activeLoans.length > 0) {
                                    if (availableQty > 0) {
                                        loanBadge = `<span style="color:#f59e0b; font-size:0.75rem; margin-left:8px;">⚠️ Prêté (${activeLoans.length}/${totalQty} à ${activeLoans.map(l => l.borrower_name).join(', ')})</span>`;
                                    } else {
                                        loanBadge = `<span style="color:var(--danger); font-size:0.75rem; margin-left:8px;">❌ Tout prêté (${activeLoans.length}/${totalQty} à ${activeLoans.map(l => l.borrower_name).join(', ')})</span>`;
                                    }
                                } else {
                                    loanBadge = `<span style="color:#10B981; font-size:0.75rem; margin-left:8px;">✅ (${totalQty}/${totalQty})</span>`;
                                }
                                return `
                                    <tr style="border-bottom: 1px solid var(--border); background: rgba(255,255,255,0.01);">
                                        <td style="padding: 12px; font-weight: 500;">
                                            ${eq.name} 
                                            ${loanBadge}
                                        </td>
                                        <td style="padding: 12px;">${eq.brand || '-'}</td>
                                        <td style="padding: 12px;">${tagsHtml}</td>
                                        <td style="padding: 12px; max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 0.85rem; color: var(--text-secondary);">
                                            ${eq.description || '-'}
                                        </td>
                                        <td style="padding: 12px;">
                                            <div style="display: flex; gap: 8px;">
                                                <button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" onclick="openEditModal(${eq.id})">✏️ Editer</button>
                                                ${availableQty > 0 ? `<button class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" onclick="openLoanModal(${eq.id})">🤝 Prêter</button>` : ''}
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            container.innerHTML = html;
        }
    }

    async function loadEquipmentsView() {
        if (!document.getElementById('eq-toolbar')) {
            mainView.innerHTML = `
                <div id="eq-toolbar" style="display: flex; gap: 16px; margin-bottom: 24px; align-items: center; justify-content: space-between; flex-wrap: wrap;">
                    <div style="flex: 1; min-width: 250px;">
                        <input type="text" id="eq-search-input" value="${searchQueryText}" placeholder="Rechercher par nom, marque, description, tag..." style="width: 100%; padding: 10px 14px; border-radius: 8px; background: var(--bg-panel); color: white; border: 1px solid var(--border); font-size: 0.95rem; outline: none;">
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button id="btn-view-grid" class="btn ${currentViewMode==='grid'?'btn-primary':'btn-secondary'}" onclick="setViewMode('grid')">🔲 Grille</button>
                        <button id="btn-view-list" class="btn ${currentViewMode==='list'?'btn-primary':'btn-secondary'}" onclick="setViewMode('list')">📄 Liste</button>
                    </div>
                </div>
                <div id="eq-container"></div>
            `;
            document.getElementById('eq-search-input').addEventListener('input', (e) => {
                searchQueryText = e.target.value;
                renderEquipments();
            });
        }
        
        try {
            currentEquipments = await ApiService.getEquipments();
            renderEquipments();
        } catch (error) {
            console.error(error);
            document.getElementById('eq-container').innerHTML = '<p style="color: var(--danger);">Erreur lors du chargement du matériel.</p>';
        }
    }

    async function loadLoansView() {
        mainView.innerHTML = '<p>Chargement des prêts...</p>';
        try {
            currentEquipments = await ApiService.getEquipments(); // ensure fresh equipments
            currentLoans = await ApiService.getLoans();
            currentSettings = await ApiService.getSettings();
            
            mainView.innerHTML = `
                <div id="loans-toolbar" style="display: flex; gap: 16px; margin-bottom: 24px; align-items: center; justify-content: space-between; flex-wrap: wrap;">
                    <div style="flex: 1; min-width: 250px;">
                        <input type="text" id="loans-search-input" value="${loansSearchQueryText}" placeholder="Rechercher par matériel, emprunteur, remarques, statut, dates..." style="width: 100%; padding: 10px 14px; border-radius: 8px; background: var(--bg-panel); color: white; border: 1px solid var(--border); font-size: 0.95rem; outline: none;">
                    </div>
                </div>
                <div id="loans-container"></div>
            `;
            
            document.getElementById('loans-search-input').addEventListener('input', (e) => {
                loansSearchQueryText = e.target.value;
                renderLoans();
            });
            
            renderLoans();
        } catch (error) {
            console.error(error);
            mainView.innerHTML = '<p style="color: var(--danger);">Erreur lors du chargement des prêts.</p>';
        }
    }

    function getLoansSortIcon(col) {
        if (loansSortColumn !== col) return '<span style="color:var(--text-secondary); opacity:0.3; margin-left: 4px;">↕</span>';
        return loansSortDirection === 'asc' ? ' ↑' : ' ↓';
    }

    window.toggleLoansSort = (col) => {
        if (loansSortColumn === col) {
            loansSortDirection = loansSortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            loansSortColumn = col;
            loansSortDirection = 'asc';
        }
        renderLoans();
    };

    function renderLoans() {
        const container = document.getElementById('loans-container');
        if (!container) return;

        let filtered = currentLoans.filter(loan => {
            const term = loansSearchQueryText.toLowerCase();
            if (!term) return true;
            
            const eq = currentEquipments.find(e => e.id === loan.equipment_id);
            const eqName = eq ? eq.name.toLowerCase() : '';
            const borrowerName = (loan.borrower_name || '').toLowerCase();
            const borrowerPhone = (loan.borrower_phone || '').toLowerCase();
            const borrowerDetails = (loan.borrower_details || '').toLowerCase();
            const initialCondition = (loan.initial_condition || '').toLowerCase();
            const initialComments = (loan.initial_comments || '').toLowerCase();
            const returnCondition = (loan.return_condition || '').toLowerCase();
            const returnComments = (loan.return_comments || '').toLowerCase();
            const statusText = loan.return_date ? `rendu le ${loan.return_date}`.toLowerCase() : 'en cours';
            const loanDate = (loan.loan_date || '').toLowerCase();
            const expectedReturnDate = (loan.expected_return_date || '').toLowerCase();

            return eqName.includes(term) ||
                   borrowerName.includes(term) ||
                   borrowerPhone.includes(term) ||
                   borrowerDetails.includes(term) ||
                   initialCondition.includes(term) ||
                   initialComments.includes(term) ||
                   returnCondition.includes(term) ||
                   returnComments.includes(term) ||
                   statusText.includes(term) ||
                   loanDate.includes(term) ||
                   expectedReturnDate.includes(term);
        });

        filtered.sort((a, b) => {
            let valA, valB;
            if (loansSortColumn === 'equipment') {
                const eqA = currentEquipments.find(e => e.id === a.equipment_id);
                const eqB = currentEquipments.find(e => e.id === b.equipment_id);
                valA = eqA ? eqA.name.toLowerCase() : '';
                valB = eqB ? eqB.name.toLowerCase() : '';
            } else if (loansSortColumn === 'borrower') {
                valA = (a.borrower_name || '').toLowerCase();
                valB = (b.borrower_name || '').toLowerCase();
            } else if (loansSortColumn === 'loan_date') {
                valA = a.loan_date || '';
                valB = b.loan_date || '';
            } else if (loansSortColumn === 'expected_return_date') {
                valA = a.expected_return_date || '';
                valB = b.expected_return_date || '';
            } else if (loansSortColumn === 'condition') {
                valA = (a.initial_condition || '').toLowerCase();
                valB = (b.initial_condition || '').toLowerCase();
            } else if (loansSortColumn === 'status') {
                valA = a.return_date ? '1_' + a.return_date : '0_en_cours';
                valB = b.return_date ? '1_' + b.return_date : '0_en_cours';
            } else {
                valA = a[loansSortColumn] || '';
                valB = b[loansSortColumn] || '';
            }

            if (valA < valB) return loansSortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return loansSortDirection === 'asc' ? 1 : -1;
            return 0;
        });

        if (filtered.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; margin-top: 60px; color: var(--text-secondary);">
                    <div style="font-size: 3rem; margin-bottom: 16px;">🤝</div>
                    <h2>Aucun prêt trouvé</h2>
                    <p>Modifiez vos critères de recherche.</p>
                </div>
            `;
            return;
        }

        let html = `
            <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border); text-align: left; background: rgba(0,0,0,0.2);">
                        <th style="padding: 12px; cursor: pointer; user-select: none;" onclick="toggleLoansSort('equipment')">Matériel ${getLoansSortIcon('equipment')}</th>
                        <th style="padding: 12px; cursor: pointer; user-select: none;" onclick="toggleLoansSort('borrower')">Emprunteur ${getLoansSortIcon('borrower')}</th>
                        <th style="padding: 12px; cursor: pointer; user-select: none;" onclick="toggleLoansSort('loan_date')">Date de Prêt ${getLoansSortIcon('loan_date')}</th>
                        <th style="padding: 12px; cursor: pointer; user-select: none;" onclick="toggleLoansSort('condition')">États & Remarques ${getLoansSortIcon('condition')}</th>
                        <th style="padding: 12px; cursor: pointer; user-select: none;" onclick="toggleLoansSort('status')">Statut ${getLoansSortIcon('status')}</th>
                        <th style="padding: 12px;">Action</th>
                    </tr>
                </thead>
                <tbody>
        `;

        filtered.forEach(loan => {
            const eq = currentEquipments.find(e => e.id === loan.equipment_id);
            let eqName = eq ? eq.name : 'Matériel inconnu';
            if (loan.quantity) {
                eqName += ` (x${loan.quantity})`;
            }
            const isReturned = !!loan.return_date;
            
            const lDate = loan.loan_date;
            
            const contactInfo = `<div style="font-weight: bold;">${loan.borrower_name}</div>`;

            const datesInfo = `
                <div style="font-size: 0.9rem;">Prêt : ${lDate}</div>
            `;

            let conditionInfo = `
                <div style="font-size: 0.85rem;"><strong>Initial:</strong> <span class="tag" style="padding: 2px 6px; font-size: 0.75rem; background: rgba(59, 130, 246, 0.2); border: 1px solid #3b82f6;">${loan.initial_condition}</span></div>
            `;
            if (isReturned) {
                conditionInfo += `
                    <div style="font-size: 0.85rem; margin-top: 4px;"><strong>Retour:</strong> <span class="tag" style="padding: 2px 6px; font-size: 0.75rem; background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981;">${loan.return_condition || 'Inconnu'}</span></div>
                `;
            }

            // Check if returned and return date is older than configured months
            const purgeDelaySetting = currentSettings.find(s => s.key === 'purge_delay_months') || { value: '12' };
            const purgeMonths = parseInt(purgeDelaySetting.value) || 12;

            let canPurge = false;
            if (isReturned && loan.return_date) {
                const retDate = new Date(loan.return_date);
                const limitDate = new Date();
                limitDate.setMonth(limitDate.getMonth() - purgeMonths);
                if (retDate < limitDate) {
                    canPurge = true;
                }
            }

            html += `
                <tr style="border-bottom: 1px solid var(--border); ${isReturned ? 'opacity: 0.75;' : ''}">
                    <td style="padding: 12px; font-weight: 500;">${eqName}</td>
                    <td style="padding: 12px;">${contactInfo}</td>
                    <td style="padding: 12px;">${datesInfo}</td>
                    <td style="padding: 12px;">${conditionInfo}</td>
                    <td style="padding: 12px;">
                        ${isReturned ? `<span style="color:var(--success); font-weight: 600;">Rendu le ${loan.return_date}</span>` : `<span style="color:var(--danger); font-weight: 600;">En cours</span>`}
                    </td>
                    <td style="padding: 12px; display: flex; gap: 8px; align-items: center; justify-content: flex-start; height: 100%;">
                        <button class="btn btn-secondary" style="padding:6px 12px; font-size:0.8rem;" onclick="viewLoanDetails(${loan.id})">📄 Détails</button>
                        ${!isReturned ? `<button class="btn btn-secondary" style="padding:6px 12px; font-size:0.8rem;" onclick="returnLoan(${loan.id})">↩️ Rendre</button>` : ''}
                        ${canPurge ? `<button class="btn btn-secondary" style="color:var(--danger); border-color:var(--danger); padding:6px 12px; font-size:0.8rem;" onclick="purgeLoan(${loan.id})">🗑️ Purger</button>` : ''}
                    </td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        container.innerHTML = html;
    }

    window.viewLoanDetails = async (loanId) => {
        console.log("viewLoanDetails called for loanId:", loanId, typeof loanId);
        const detailsModal = document.getElementById('loan-details-modal');
        const detailsBody = document.getElementById('loan-details-body');
        
        // Find the loan and its equipment
        const loan = currentLoans.find(l => l.id === loanId);
        console.log("Found loan:", loan, "currentLoans list:", currentLoans);
        if (!loan) return;
        
        const eq = currentEquipments.find(e => e.id === loan.equipment_id);
        const eqName = eq ? eq.name : 'Matériel inconnu';
        
        document.getElementById('loan-details-title').textContent = `Fiche de Prêt : ${eqName}`;
        
        const isReturned = !!loan.return_date;
        const startPhotos = loan.photos ? loan.photos.filter(p => p.photo_type === 'loan_start') : [];
        const endPhotos = loan.photos ? loan.photos.filter(p => p.photo_type === 'loan_end') : [];
        
        let bodyHtml = `
            <!-- SECTION DEPART -->
            <div style="background: rgba(255,255,255,0.03); padding: 16px; border-radius: 8px; border: 1px solid var(--border);">
                <h4 style="margin: 0 0 12px 0; color: var(--accent); display:flex; align-items:center; gap:8px;">
                    🛫 Détails du Prêt (Départ)
                </h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 0.9rem;">
                    <div>
                        <strong style="color:var(--text-secondary);">Emprunteur :</strong> ${loan.borrower_name}
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">Téléphone :</strong> ${loan.borrower_phone || '-'}
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">Date de Prêt :</strong> ${loan.loan_date}
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">Retour Prévu :</strong> ${loan.expected_return_date || '-'}
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">État Initial :</strong> 
                        <span class="tag" style="padding: 2px 6px; font-size: 0.75rem; background: rgba(59, 130, 246, 0.2); border: 1px solid #3b82f6;">${loan.initial_condition}</span>
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">Quantité prêtée :</strong> ${loan.quantity || 1}
                    </div>
                </div>
                ${loan.borrower_details ? `
                <div style="margin-top: 12px; font-size: 0.9rem; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 8px;">
                    <strong style="color:var(--text-secondary);">Détails de l'emprunteur :</strong>
                    <div style="margin-top: 4px; padding: 8px; background: var(--bg-dark); border-radius: 4px; font-style: italic;">${loan.borrower_details}</div>
                </div>` : ''}
                ${loan.initial_comments ? `
                <div style="margin-top: 12px; font-size: 0.9rem;">
                    <strong style="color:var(--text-secondary);">Remarques initiales :</strong>
                    <div style="margin-top: 4px; padding: 8px; background: var(--bg-dark); border-radius: 4px; font-style: italic;">"${loan.initial_comments}"</div>
                </div>` : ''}
                
                <!-- Photos de départ -->
                <div style="margin-top: 16px;">
                    <strong style="color:var(--text-secondary); display:block; margin-bottom:8px;">Photos de départ :</strong>
                    ${startPhotos.length > 0 ? `
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        ${startPhotos.map(p => `
                            <img src="${API_URL.replace('/api', '')}${p.url}" 
                                 style="width: 100px; height: 100px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border); cursor: pointer;"
                                 onclick="viewLoanPhoto('${p.url}')"
                            >
                        `).join('')}
                    </div>` : '<span style="font-size:0.85rem; color:var(--text-secondary);">Aucune photo prise au départ.</span>'}
                </div>
            </div>
            
            <!-- SECTION RETOUR -->
            <div style="background: rgba(255,255,255,0.03); padding: 16px; border-radius: 8px; border: 1px solid var(--border);">
                <h4 style="margin: 0 0 12px 0; color: var(--success); display:flex; align-items:center; gap:8px;">
                    🛬 Détails du Retour
                </h4>
                ${isReturned ? `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 0.9rem;">
                    <div>
                        <strong style="color:var(--text-secondary);">Date de Retour :</strong> ${loan.return_date}
                    </div>
                    <div>
                        <strong style="color:var(--text-secondary);">État au Retour :</strong> 
                        <span class="tag" style="padding: 2px 6px; font-size: 0.75rem; background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981;">${loan.return_condition || 'Inconnu'}</span>
                    </div>
                </div>
                ${loan.return_comments ? `
                <div style="margin-top: 12px; font-size: 0.9rem;">
                    <strong style="color:var(--text-secondary);">Remarques de retour :</strong>
                    <div style="margin-top: 4px; padding: 8px; background: var(--bg-dark); border-radius: 4px; font-style: italic;">"${loan.return_comments}"</div>
                </div>` : ''}
                
                <!-- Photos de retour -->
                <div style="margin-top: 16px;">
                    <strong style="color:var(--text-secondary); display:block; margin-bottom:8px;">Photos de retour :</strong>
                    ${endPhotos.length > 0 ? `
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        ${endPhotos.map(p => `
                            <img src="${API_URL.replace('/api', '')}${p.url}" 
                                 style="width: 100px; height: 100px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border); cursor: pointer;"
                                 onclick="viewLoanPhoto('${p.url}')"
                            >
                        `).join('')}
                    </div>` : '<span style="font-size:0.85rem; color:var(--text-secondary);">Aucune photo prise au retour.</span>'}
                </div>
                ` : `
                <div style="text-align: center; padding: 12px; color: var(--text-secondary); font-style: italic; font-size: 0.9rem;">
                    Le matériel n'a pas encore été retourné.
                </div>
                `}
            </div>
        `;
        
        detailsBody.innerHTML = bodyHtml;
        detailsModal.style.display = 'flex';
    };

    window.viewLoanPhoto = (url) => {
        currentMediaList = [{ url: url }];
        currentMediaIndex = 0;
        document.getElementById('media-viewer-modal').style.display = 'flex';
        renderMediaViewer();
    };

    window.purgeLoan = async (loanId) => {
        try {
            await ApiService.deleteLoan(loanId);
            await loadLoansView();
        } catch(e) {
            console.error(e);
            alert("Erreur lors de la suppression du prêt de l'historique.");
        }
    };

    async function loadSettingsView() {
        mainView.innerHTML = '<p>Chargement des paramètres...</p>';
        try {
            const settings = await ApiService.getSettings();
            const tags = await ApiService.getTags();
            
            const photosUrls = settings.find(s => s.key === 'search_urls_photos') || { value: 'https://duckduckgo.com' };
            const manualsUrls = settings.find(s => s.key === 'search_urls_manuals') || { value: 'https://duckduckgo.com' };
            const purgeDelaySetting = settings.find(s => s.key === 'purge_delay_months') || { value: '12' };

            let html = `
                <div style="max-width: 600px;">
                    <div style="background: var(--bg-panel); padding: 24px; border-radius: 12px; border: 1px solid var(--border); margin-bottom: 24px;">
                        <h3 style="margin-bottom: 16px; color: var(--accent);">Recherche Web (Sites favoris)</h3>
                        <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:12px;">Une URL par ligne.</p>
                        
                        <div class="form-group">
                            <label>Sites de référence pour les photos</label>
                            <textarea id="setting-photos-url" rows="3" style="width: 100%; padding: 8px; border-radius: 8px; background: var(--bg-dark); color: white; border: 1px solid var(--border);">${photosUrls.value}</textarea>
                        </div>
                        
                        <div class="form-group">
                            <label>Sites de référence pour les manuels & fiches techniques</label>
                            <textarea id="setting-manuals-url" rows="3" style="width: 100%; padding: 8px; border-radius: 8px; background: var(--bg-dark); color: white; border: 1px solid var(--border);">${manualsUrls.value}</textarea>
                        </div>
                        
                        <button class="btn btn-primary" onclick="saveSearchUrls()">Enregistrer les sites</button>
                    </div>

                    <div style="background: var(--bg-panel); padding: 24px; border-radius: 12px; border: 1px solid var(--border); margin-bottom: 24px;">
                        <h3 style="margin-bottom: 16px; color: var(--accent);">Purge de l'historique</h3>
                        <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:12px;">Définissez le délai de conservation des prêts retournés avant qu'ils ne puissent être purgés.</p>
                        
                        <div class="form-group">
                            <label>Délai de conservation (en mois)</label>
                            <input type="number" id="setting-purge-delay" min="0" value="${purgeDelaySetting.value}" style="width: 100px; padding: 8px; border-radius: 8px; background: var(--bg-dark); color: white; border: 1px solid var(--border);">
                        </div>
                        
                        <button class="btn btn-primary" onclick="savePurgeDelay()">Enregistrer le délai</button>
                    </div>

                    <div style="background: var(--bg-panel); padding: 24px; border-radius: 12px; border: 1px solid var(--border);">
                        <h3 style="margin-bottom: 16px; color: var(--accent);">Gestion des Tags</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <div style="display: flex; gap: 12px; align-items: flex-end;">
                                <div class="form-group" style="margin-bottom: 0; flex: 1;">
                                    <label>Nom du tag</label>
                                    <input type="text" id="new-tag-name" placeholder="Ex: Micro">
                                </div>
                                <div class="form-group" style="margin-bottom: 0; width: 80px;">
                                    <label>Couleur</label>
                                    <input type="color" id="new-tag-color" value="#3b82f6" style="padding: 2px; height: 42px;">
                                </div>
                                <button class="btn btn-primary" onclick="createNewTag()" style="height: 42px;">Ajouter</button>
                            </div>
                        </div>

                        <div style="display: flex; flex-direction: column; gap: 8px;">
            `;

            if (tags.length === 0) {
                html += '<p style="color: var(--text-secondary);">Aucun tag enregistré.</p>';
            } else {
                tags.forEach(tag => {
                    html += `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; border: 1px solid var(--border); border-radius: 8px; background: rgba(255,255,255,0.02);">
                            <span class="tag" style="background-color: ${tag.color}40; border: 1px solid ${tag.color}; padding: 6px 12px; font-size: 0.85rem;">${tag.name}</span>
                            <button class="btn btn-secondary" style="color: var(--danger); border-color: var(--danger); padding: 4px 8px; font-size: 0.75rem;" onclick="deleteTag(${tag.id})">Supprimer</button>
                        </div>
                    `;
                });
            }

            html += `
                        </div>
                    </div>
                </div>
            `;
            
            mainView.innerHTML = html;
        } catch(e) {
            console.error(e);
            mainView.innerHTML = `<p style="color: var(--danger);">Erreur lors du chargement des paramètres : ${e.message} - ${e.stack}</p>`;
        }
    }

    window.saveSearchUrls = async () => {
        const photosVal = document.getElementById('setting-photos-url').value;
        const manualsVal = document.getElementById('setting-manuals-url').value;
        try {
            await ApiService.saveSetting('search_urls_photos', photosVal);
            await ApiService.saveSetting('search_urls_manuals', manualsVal);
            alert('Sites de référence enregistrés avec succès');
        } catch(e) {
            alert('Erreur lors de la sauvegarde des sites');
        }
    };

    window.savePurgeDelay = async () => {
        const val = document.getElementById('setting-purge-delay').value;
        try {
            await ApiService.saveSetting('purge_delay_months', val);
            alert('Délai de purge enregistré avec succès');
        } catch(e) {
            alert('Erreur lors de la sauvegarde du délai');
        }
    };

    window.createNewTag = async () => {
        const name = document.getElementById('new-tag-name').value.trim();
        const color = document.getElementById('new-tag-color').value;
        
        if (!name) return;
        
        try {
            await ApiService.createTag({ name, color });
            loadSettingsView();
        } catch(e) {
            alert('Erreur lors de la création du tag');
        }
    };

    window.deleteTag = async (id) => {
        try {
            await ApiService.deleteTag(id);
            loadSettingsView();
        } catch(e) {
            console.error(e);
            alert('Erreur lors de la suppression du tag');
        }
    };

    // Add media viewer logic
    let currentMediaList = [];
    let currentMediaIndex = 0;

    window.viewEquipmentMedia = (eqId, type) => {
        const eq = currentEquipments.find(e => e.id === eqId);
        if (!eq) return;

        if (type === 'photos') {
            const prodPhotos = (eq.photos || []).filter(p => !p.loan_id || p.photo_type === 'equipment');
            currentMediaList = [...prodPhotos].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        } else {
            currentMediaList = [...(eq.documents || [])]
                .filter(d => d.doc_type === type)
                .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        }

        if (currentMediaList.length === 0) {
            alert("Aucun media de ce type n'est associé à ce matériel.");
            return;
        }

        currentMediaIndex = 0;
        document.getElementById('media-viewer-modal').style.display = 'flex';
        renderMediaViewer();
    };

    window.renderMediaViewer = () => {
        if (currentMediaList.length === 0) return;
        const media = currentMediaList[currentMediaIndex];
        const content = document.getElementById('media-content');
        const mediaPath = media.url || media.path;
        const url = API_URL.replace('/api', '') + mediaPath;
        
        let html = '';
        if (mediaPath.toLowerCase().endsWith('.pdf')) {
            html = `<iframe src="${url}" style="width:100%; height:100%; border:none;"></iframe>`;
        } else {
            html = `<img src="${url}" style="max-width:100%; max-height:100%; object-fit:contain; border-radius: 8px;">`;
        }
        content.innerHTML = html;
        document.getElementById('media-counter').textContent = `${currentMediaIndex + 1} / ${currentMediaList.length}`;
        document.getElementById('media-prev').style.display = currentMediaIndex > 0 ? 'block' : 'none';
        document.getElementById('media-next').style.display = currentMediaIndex < currentMediaList.length - 1 ? 'block' : 'none';
    };

    document.getElementById('close-media-viewer')?.addEventListener('click', () => {
        document.getElementById('media-viewer-modal').style.display = 'none';
        document.getElementById('media-content').innerHTML = ''; // Clear iframe to stop loading
    });
    document.getElementById('media-prev')?.addEventListener('click', () => {
        if (currentMediaIndex > 0) { currentMediaIndex--; renderMediaViewer(); }
    });
    document.getElementById('media-next')?.addEventListener('click', () => {
        if (currentMediaIndex < currentMediaList.length - 1) { currentMediaIndex++; renderMediaViewer(); }
    });

    window.viewLoanPhoto = (url) => {
        currentMediaList = [{ url: url }];
        currentMediaIndex = 0;
        document.getElementById('media-viewer-modal').style.display = 'flex';
        renderMediaViewer();
    };

});
