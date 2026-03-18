// 1. Function to upload a new notice
async function uploadNotice() {
    // Get the inputs from the page
    const titleInput = document.getElementById('noticeTitle');
    const categoryInput = document.getElementById('noticeCategory');
    const fileInput = document.getElementById('noticeFile');
    const submitBtn = document.querySelector('.btn-primary');

    const title = titleInput ? titleInput.value : '';
    const category = categoryInput ? categoryInput.value : 'important';
    const file = fileInput && fileInput.files.length > 0 ? fileInput.files[0] : null;

    // Make sure the user provided both
    if (!title || !file) {
        alert("Please select a file and enter a title.");
        return;
    }

    try {
        // Change button state
        const originalBtnContent = submitBtn.innerHTML;
        submitBtn.innerHTML = 'Uploading...';
        submitBtn.disabled = true;

        // Step A: Upload the file to the "notices" Storage bucket
        const filePath = `uploads/${Date.now()}_${file.name}`;
        
        const { data: uploadData, error: uploadError } = await supabaseClient
            .storage
            .from('notices')
            .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Step B: Get the public URL of the uploaded file
        const { data: publicUrlData } = supabaseClient
            .storage
            .from('notices')
            .getPublicUrl(filePath);
            
        const fileUrl = publicUrlData.publicUrl;

        // Step C: Store the title, file URL, and metadata in the "notices" database table
        const { error: dbError } = await supabaseClient
            .from('notices')
            .insert([
                { 
                    title: title, 
                    category: category,
                    file_name: file.name,
                    file_url: fileUrl, 
                    created_at: new Date().toISOString()
                }
            ]);

        // Specific error handling if the table does not exist
        if (dbError) {
            if (dbError.code === '42P01') {
                throw new Error("Table 'notices' not found! Make sure to create it in your Supabase dashboard.");
            }
            throw dbError;
        }

        alert("Notice uploaded successfully!");
        
        // Clear the form fields after successful upload
        const form = document.getElementById('uploadForm');
        if (form) form.reset();

        // Refresh the list if we are on the page that displays them
        loadNotices();

    } catch (error) {
        console.error("Error uploading notice:", error);
        alert("Failed to upload notice: " + error.message);
    } finally {
        if (submitBtn) {
            submitBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <polyline points="19 12 12 19 5 12"></polyline>
                </svg>
                Upload Notice
            `;
            submitBtn.disabled = false;
        }
    }
}

// Helper function to capitalize category and set correct class
function getCategoryDetails(category) {
    const cat = category ? category.toLowerCase() : 'important';
    return {
        label: cat.charAt(0).toUpperCase() + cat.slice(1),
        className: cat === 'important' ? '' : `tag-${cat}` // The CSS has tag-update, tag-event, tag-policy
    };
}

// 2. Function to fetch and display notices
async function loadNotices() {
    // Find the valid ID in the new styling update
    const noticesGrid = document.getElementById('noticesGrid') || document.getElementById('notices');
    
    // If the div doesn't exist on this page, don't run the rest of the code
    if (!noticesGrid) return;

    try {
        noticesGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-secondary);">
                Loading notices...
            </div>`;

        // Fetch all notices from the table, sorting by newest first
        const { data: notices, error } = await supabaseClient
            .from('notices')
            .select('*')
            .order('created_at', { ascending: false });

        // Specific error handling if the table does not exist
        if (error) {
            if (error.code === '42P01') {
                throw new Error("Table 'notices' not found! Make sure to create it in your Supabase dashboard.");
            }
            throw error;
        }

        // Clear the loading text
        noticesGrid.innerHTML = "";

        // If there are no notices, show a friendly message
        if (notices.length === 0) {
            noticesGrid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-secondary);">
                    No notices found. Add some from the Admin Dashboard!
                </div>`;
            return;
        }

        // Loop through each notice and add it to the page
        notices.forEach(notice => {
            const categoryDetails = getCategoryDetails(notice.category);
            
            // Format date timestamp dynamically
            let dateStr = 'Recently';
            if (notice.created_at) {
                const dateObj = new Date(notice.created_at);
                dateStr = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            }

            // Check if new (e.g. within last 24 hours) for the dot indicator
            let isNewClass = '';
            if (notice.created_at) {
                const diffTime = Math.abs(new Date() - new Date(notice.created_at));
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays <= 2) isNewClass = 'new-notice';
            }

            const article = document.createElement('article');
            article.className = `notice-card ${isNewClass}`;
            article.innerHTML = `
                <div class="notice-tag ${categoryDetails.className}">${categoryDetails.label}</div>
                <h2 class="notice-title">${notice.title}</h2>
                <div class="notice-meta">
                    <span class="notice-date">${dateStr}</span>
                    <span class="notice-author">By ${notice.author || 'Admin'}</span>
                </div>
                <p class="notice-excerpt">File attached: ${notice.file_name || 'Document'}</p>
                <div class="notice-footer">
                    <a href="${notice.file_url}" target="_blank" rel="noopener noreferrer" class="btn-view-file">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                        View File
                    </a>
                </div>
            `;
            noticesGrid.appendChild(article);
        });

    } catch (error) {
        console.error("Error loading notices:", error);
        noticesGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: #f87171;">
                <h2>Error Loading Notices</h2>
                <p>${error.message}</p>
            </div>`;
    }
}

// Automatically load notices when the script runs
loadNotices();
