# Implementation Plan: Project Document Management in Executive Dashboard

## Objective
Add document management functionality to the Project Management page (`ProjectManagement.jsx`) so that executives can view, add, and manage documents for each project in a dedicated section within the project details view.

---

## Current State Analysis

### Existing Components
1. **ProjectDocuments.jsx** (Employee/Team view)
   - Full-featured document management component
   - Supports upload, view, edit, delete operations
   - Uses `project_documents` table in Supabase
   - Stores files in `project-docs` storage bucket
   - Supports document types: Requirements, Tech Stack, Project Tasks, Other

2. **ProjectManagement.jsx** (Executive view)
   - Currently shows: Project list (sidebar) + Project members (main panel)
   - Has delete mode functionality
   - Missing: Document management section

### Database Schema
- **Table**: `project_documents`
  - `id` (uuid)
  - `project_id` (uuid, FK to projects)
  - `title` (text)
  - `content` (text)
  - `doc_type` (text: requirements, tech_stack, project_tasks, other)
  - `file_url` (text, nullable)
  - `created_by` (uuid, FK to profiles)
  - `created_at` (timestamp)

- **Storage Bucket**: `project-docs`
  - Organized by project: `{project_id}/{random_filename}.{ext}`

---

## Implementation Plan

### Phase 1: UI Layout Modification
**Goal**: Add a third panel/section for documents in the Project Management page

#### 1.1 Update Layout Structure
- **Current**: 2-column layout (Projects List | Project Details)
- **New**: 3-section layout with tabs or accordion
  - Projects List (left sidebar - unchanged)
  - Project Details (main area with tabs):
    - Tab 1: **Team Members** (existing content)
    - Tab 2: **Documents** (new)

**Alternative Approach** (Simpler):
- Keep 2-column layout
- Add a "Documents" section BELOW the members list in the right panel
- Use a collapsible/expandable section

#### 1.2 Add Tab Navigation Component
```javascript
const [activeTab, setActiveTab] = useState('members'); // 'members' | 'documents'
```

---

### Phase 2: Document Display Component
**Goal**: Show all documents for the selected project

#### 2.1 State Management
Add to `ProjectManagement.jsx`:
```javascript
const [projectDocuments, setProjectDocuments] = useState([]);
const [loadingDocs, setLoadingDocs] = useState(false);
```

#### 2.2 Fetch Documents Function
```javascript
const fetchProjectDocuments = async (projectId) => {
  setLoadingDocs(true);
  try {
    const { data, error } = await supabase
      .from('project_documents')
      .select('*, profiles:created_by(full_name, role)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    setProjectDocuments(data || []);
  } catch (error) {
    console.error('Error fetching documents:', error);
    addToast?.('Failed to load documents', 'error');
  } finally {
    setLoadingDocs(false);
  }
};
```

#### 2.3 Document Grid/List UI
- Reuse design patterns from `ProjectDocuments.jsx`
- Show document cards with:
  - Icon (based on doc_type)
  - Title
  - Description/Content preview
  - Upload date & uploader name
  - File download link (if file_url exists)
  - Actions: View, Delete

---

### Phase 3: Add Document Functionality
**Goal**: Allow executives to upload new documents

#### 3.1 Add Document Modal
- Similar to existing `ProjectDocuments.jsx` modal
- Fields:
  - Title (required)
  - Type (dropdown: Requirements, Tech Stack, Project Tasks, Other)
  - Description (optional)
  - File Upload (optional)

#### 3.2 Upload Logic
```javascript
const handleAddDocument = async () => {
  // 1. Upload file to storage (if provided)
  // 2. Insert record to project_documents table
  // 3. Refresh document list
  // 4. Send notifications to project members
};
```

#### 3.3 File Upload to Supabase Storage
```javascript
const uploadFile = async (file, projectId) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${projectId}/${Math.random().toString(36).substring(7)}.${fileExt}`;
  
  const { error } = await supabase.storage
    .from('project-docs')
    .upload(fileName, file);
  
  if (error) throw error;
  
  const { data } = supabase.storage
    .from('project-docs')
    .getPublicUrl(fileName);
  
  return data.publicUrl;
};
```

---

### Phase 4: Document Actions
**Goal**: View, download, and delete documents

#### 4.1 View/Preview Document
- Modal with iframe for PDFs
- Image preview for images
- Google Docs viewer for Office files
- Download link for other types

#### 4.2 Delete Document
```javascript
const handleDeleteDocument = async (docId) => {
  if (!confirm('Delete this document?')) return;
  
  try {
    const { error } = await supabase
      .from('project_documents')
      .delete()
      .eq('id', docId);
    
    if (error) throw error;
    addToast?.('Document deleted', 'success');
    fetchProjectDocuments(selectedProject.id);
  } catch (error) {
    addToast?.('Failed to delete document', 'error');
  }
};
```

---

### Phase 5: Integration & Polish

#### 5.1 Trigger Document Fetch
- When a project is selected: `fetchProjectDocuments(project.id)`
- After adding a document: refresh list
- After deleting a document: refresh list

#### 5.2 Empty States
- "No documents yet" message with "Add Document" CTA
- Loading skeleton while fetching

#### 5.3 Responsive Design
- Ensure layout works on different screen sizes
- Mobile: Stack sections vertically

#### 5.4 Notifications (Optional Enhancement)
- Notify project members when a new document is added
- Similar to existing notification system in `ProjectDocuments.jsx`

---

## File Changes Summary

### Files to Modify
1. **`ProjectManagement.jsx`**
   - Add document state management
   - Add `fetchProjectDocuments` function
   - Add document upload modal
   - Add document display section (tab or collapsible)
   - Add delete document handler

### Files to Reference (No Changes)
1. **`ProjectDocuments.jsx`** - Use as reference for:
   - Document card UI design
   - Upload modal structure
   - File upload logic
   - Document type icons and colors

---

## Step-by-Step Execution Order

1. ✅ **Review existing code** (Done)
2. **Add state variables** for documents
3. **Create `fetchProjectDocuments` function**
4. **Add tab/section UI** for Documents
5. **Display documents** in grid/list format
6. **Create "Add Document" modal**
7. **Implement file upload** to Supabase storage
8. **Implement document deletion**
9. **Add document preview/view** functionality
10. **Test thoroughly** with different file types
11. **Polish UI** and add loading states

---

## Design Considerations

### UI Placement Options
**Option A: Tabbed Interface** (Recommended)
- Clean separation between Members and Documents
- Easy to navigate
- Professional look

**Option B: Accordion/Collapsible**
- All info on one page
- Requires scrolling
- Good for quick overview

**Recommendation**: Use **Option A (Tabs)** for better UX

### Document Display
- Use card-based grid layout (similar to existing ProjectDocuments)
- Show 3-4 cards per row on desktop
- Include visual indicators for document type
- Preview thumbnails for images

---

## Testing Checklist

- [ ] Upload document with file
- [ ] Upload document without file (text only)
- [ ] View/preview different file types (PDF, images, Office docs)
- [ ] Delete document
- [ ] Switch between projects (documents update correctly)
- [ ] Empty state displays correctly
- [ ] Loading states work
- [ ] Error handling (failed uploads, network errors)
- [ ] Mobile responsiveness

---

## Estimated Complexity
- **Time**: 2-3 hours
- **Difficulty**: Medium
- **Risk**: Low (reusing existing patterns)

---

## Next Steps
Once you approve this plan, I will:
1. Start with Phase 1 (UI Layout)
2. Implement each phase sequentially
3. Test after each major addition
4. Provide progress updates

**Ready to proceed?**
