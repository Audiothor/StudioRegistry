const API_URL = '/api';

class ApiService {
    static async getEquipments() {
        const response = await fetch(`${API_URL}/equipments/`, { cache: 'no-store' });
        return response.json();
    }

    static async createEquipment(equipment) {
        const response = await fetch(`${API_URL}/equipments/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(equipment)
        });
        return response.json();
    }

    static async updateEquipment(id, equipment) {
        const response = await fetch(`${API_URL}/equipments/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(equipment)
        });
        return response.json();
    }

    static async getTags() {
        const response = await fetch(`${API_URL}/tags/`);
        return response.json();
    }

    static async createTag(tag) {
        const response = await fetch(`${API_URL}/tags/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tag)
        });
        return response.json();
    }

    static async deleteTag(id) {
        const response = await fetch(`${API_URL}/tags/${id}`, {
            method: 'DELETE'
        });
        return response.json();
    }

    static async getSettings() {
        const response = await fetch(`${API_URL}/settings/`);
        return response.json();
    }

    static async saveSetting(key, value) {
        const response = await fetch(`${API_URL}/settings/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key, value })
        });
        return response.json();
    }

    static async createTag(tag) {
        const response = await fetch(`${API_URL}/tags/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tag)
        });
        return response.json();
    }

    static async searchPhotos(query) {
        const response = await fetch(`${API_URL}/files/search/photo?q=${encodeURIComponent(query)}`);
        return response.json();
    }

    static async savePhoto(equipmentId, imageUrl) {
        const response = await fetch(`${API_URL}/files/photo/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ equipment_id: equipmentId, image_url: imageUrl })
        });
        return response.json();
    }

    static async searchManuals(query) {
        const response = await fetch(`${API_URL}/files/search/manual?q=${encodeURIComponent(query)}`);
        return response.json();
    }

    static async saveDocument(equipmentId, pdfUrl, docType) {
        const response = await fetch(`${API_URL}/files/manual/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ equipment_id: equipmentId, pdf_url: pdfUrl, doc_type: docType })
        });
        return response.json();
    }

    static async uploadPhoto(equipmentId, file, loanId = null, photoType = 'equipment') {
        const formData = new FormData();
        formData.append('equipment_id', equipmentId);
        formData.append('file', file);
        if (loanId !== null) {
            formData.append('loan_id', loanId);
        }
        formData.append('photo_type', photoType);
        const response = await fetch(`${API_URL}/files/photo/upload`, {
            method: 'POST',
            body: formData
        });
        if (!response.ok) throw new Error('Upload failed');
        return response.json();
    }

    static async uploadDocument(equipmentId, file, docType) {
        const formData = new FormData();
        formData.append('equipment_id', equipmentId);
        formData.append('doc_type', docType);
        formData.append('file', file);
        const response = await fetch(`${API_URL}/files/document/upload`, {
            method: 'POST',
            body: formData
        });
        if (!response.ok) throw new Error('Upload failed');
        return response.json();
    }

    static async deletePhoto(photoId) {
        const response = await fetch(`${API_URL}/files/photo/${photoId}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error('Delete photo failed');
        return response.json();
    }

    static async deleteDocument(docId) {
        const response = await fetch(`${API_URL}/files/document/${docId}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error('Delete document failed');
        return response.json();
    }

    static async reorderDocuments(updates) {
        const response = await fetch(`${API_URL}/files/document/reorder`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates)
        });
        if (!response.ok) throw new Error('Reorder documents failed');
        return response.json();
    }

    static async reorderPhotos(updates) {
        const response = await fetch(`${API_URL}/files/photo/reorder`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates)
        });
        if (!response.ok) throw new Error('Reorder photos failed');
        return response.json();
    }

    static async getLoans() {
        const response = await fetch(`${API_URL}/loans/`, { cache: 'no-store' });
        return response.json();
    }

    static async createLoan(loan) {
        const response = await fetch(`${API_URL}/loans/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loan)
        });
        return response.json();
    }

    static async returnLoan(loanId, loanReturn) {
        const response = await fetch(`${API_URL}/loans/${loanId}/return`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loanReturn)
        });
        return response.json();
    }

    static async deleteLoan(loanId) {
        const response = await fetch(`${API_URL}/loans/${loanId}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error('Delete loan failed');
        return response.json();
    }
}
