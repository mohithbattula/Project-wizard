import React, { useState, useEffect } from 'react';
import { Plus, Users, FolderOpen, UserPlus, X, Trash2, Search, Building2, ChevronDown, Check, CheckCircle, XCircle } from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import ProjectWizard from '../ProjectWizard/ProjectWizard';

const ProjectManagement = ({ addToast = () => { } }) => {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedProject, setSelectedProject] = useState(null);
    const [projectMembers, setProjectMembers] = useState([]);
    const [showProjectWizard, setShowProjectWizard] = useState(false);
    const [deleteMode, setDeleteMode] = useState(false);
    const [activeTab, setActiveTab] = useState('members'); // 'members' | 'documents'
    const [projectDocuments, setProjectDocuments] = useState([]);
    const [loadingDocs, setLoadingDocs] = useState(false);
    const [showAddDocModal, setShowAddDocModal] = useState(false);
    const [newDoc, setNewDoc] = useState({ title: '', content: '', doc_type: 'requirements' });
    const [docFile, setDocFile] = useState(null);
    const [uploadingDoc, setUploadingDoc] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [projectToDelete, setProjectToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);


    useEffect(() => {
        fetchProjects();
    }, []);

    const fetchProjects = async () => {
        try {
            const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            setProjects(data || []);
            if (data?.length > 0 && !selectedProject) {
                setSelectedProject(data[0]);
                fetchProjectMembers(data[0].id);
            }
        } catch (error) {
            console.error('Error fetching projects:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchProjectMembers = async (projectId) => {
        try {
            const { data, error } = await supabase
                .from('project_members')
                .select('*, profiles:user_id(id, full_name, email)')
                .eq('project_id', projectId);
            if (error) throw error;
            setProjectMembers(data || []);
        } catch (error) {
            console.error('Error fetching members:', error);
        }
    };

    const fetchProjectDocuments = async (projectId) => {
        setLoadingDocs(true);
        try {
            const { data, error } = await supabase
                .from('project_documents')
                .select('*, profiles:created_by(full_name, role)')
                .eq('project_id', projectId)
                .order('created_at', { ascending: false });
            if (error) throw error;
            // Attach uploader name/role
            const docs = (data || []).map(doc => ({
                ...doc,
                uploader_name: doc.profiles?.full_name || 'Unknown',
                uploader_role: doc.profiles?.role || 'Member'
            }));
            setProjectDocuments(docs);
        } catch (error) {
            console.error('Error fetching documents:', error);
            addToast?.('Failed to load documents', 'error');
        } finally {
            setLoadingDocs(false);
        }
    };

    const removeMember = async (memberId) => {
        try {
            const { error } = await supabase.from('project_members').delete().eq('id', memberId);
            if (error) throw error;
            setProjectMembers(projectMembers.filter(m => m.id !== memberId));
            addToast?.('Member removed', 'success');
        } catch (error) {
            addToast?.('Failed to remove member', 'error');
        }
    };

    const updateMemberRole = async (member, newRole) => {
        try {
            const dbRole = newRole === 'consultant' ? 'employee' : newRole;
            const { error: errorProject } = await supabase
                .from('project_members')
                .update({ role: dbRole })
                .eq('id', member.id);

            if (errorProject) throw errorProject;

            setProjectMembers(prev => prev.map(m =>
                m.id === member.id ? { ...m, role: dbRole } : m
            ));

            addToast?.('Role updated successfully', 'success');
        } catch (error) {
            console.error('Failed to update role:', error);
            addToast?.(`Update Failed: ${error.message}`, 'error');
        }
    };

    const updateProjectStatus = async (projectId, newStatus) => {
        try {
            const { error } = await supabase
                .from('projects')
                .update({ status: newStatus })
                .eq('id', projectId);
            if (error) throw error;

            setProjects(projects.map(p => p.id === projectId ? { ...p, status: newStatus } : p));
            if (selectedProject?.id === projectId) {
                setSelectedProject({ ...selectedProject, status: newStatus });
            }
            addToast?.(`Project marked as ${newStatus}`, 'success');
        } catch (error) {
            addToast?.('Failed to update project status', 'error');
        }
    };

    const handleDeleteProject = async (projectId, e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }

        const project = projects.find(p => p.id === projectId);
        if (!project) return;

        setProjectToDelete(project);
        setShowDeleteConfirm(true);
    };

    const confirmDeleteProject = async () => {
        if (!projectToDelete) return;
        const projectId = projectToDelete.id;

        try {
            console.log('Starting delete process for project:', projectId);
            setIsDeleting(true);
            setLoading(true);

            // 1. Unlink Profiles (if they reference this project as their team)
            try {
                const { error: profError } = await supabase
                    .from('profiles')
                    .update({ team_id: null })
                    .eq('team_id', projectId);
                if (profError) console.error('Error unlinking profiles:', profError);
            } catch (err) {
                console.warn('Profiles unlinking check failed (might not exist):', err);
            }

            // 2. Resolve Task Dependencies & Delete Tasks
            // First, get all task IDs to clean up their dependencies
            const { data: projectTasks, error: fetchTasksError } = await supabase
                .from('tasks')
                .select('id')
                .eq('project_id', projectId);

            if (fetchTasksError) {
                console.error('Error fetching tasks for deletion:', fetchTasksError);
            }

            if (projectTasks && projectTasks.length > 0) {
                const taskIds = projectTasks.map(t => t.id);
                console.log(`Found ${taskIds.length} tasks to clean up.`);

                // Delete Time Logs linked to these tasks
                try {
                    const { error: tlError } = await supabase
                        .from('time_logs')
                        .delete()
                        .in('task_id', taskIds);
                    if (tlError) console.warn('Error deleting time_logs:', tlError);
                } catch (err) { }

                // Delete Task Dependencies
                const cleanupTables = ['task_lifecycle_history', 'task_history', 'task_comments', 'task_attachments', 'task_proofs'];
                for (const table of cleanupTables) {
                    try {
                        await supabase.from(table).delete().in('task_id', taskIds);
                    } catch (err) {
                        console.warn(`Cleanup failed for table ${table}:`, err.message);
                    }
                }

                // Now delete the Tasks
                const { error: tError } = await supabase.from('tasks').delete().eq('project_id', projectId);
                if (tError) {
                    console.error('Error deleting tasks:', tError);
                    throw new Error(`Failed to delete tasks: ${tError.message}`);
                }
            } else {
                console.log('No tasks found for this project.');
            }

            // 3. Delete Project Members
            const { error: mError } = await supabase.from('project_members').delete().eq('project_id', projectId);
            if (mError) console.error('Error deleting members:', mError);

            // 4. Delete Team Members (if project is treated as a team)
            try {
                const { error: tmError } = await supabase.from('team_members').delete().eq('team_id', projectId);
                if (tmError) console.error('Error deleting team_members:', tmError);
            } catch (err) { }

            // 5. Delete Documents
            try {
                const { error: dError } = await supabase.from('project_documents').delete().eq('project_id', projectId);
                if (dError) console.error('Error deleting documents:', dError);
            } catch (err) { }

            // 6. Delete Project
            console.log('Executing final project deletion...');
            const { error: pError } = await supabase.from('projects').delete().eq('id', projectId);

            if (pError) {
                console.error('Final delete error:', pError);
                throw pError;
            }

            addToast?.('Project deleted successfully', 'success');

            // Update local state
            setProjects(prev => prev.filter(p => p.id !== projectId));
            if (selectedProject?.id === projectId) {
                setSelectedProject(null);
                setProjectMembers([]);
            }
        } catch (error) {
            console.error('Delete project failed:', error);
            addToast?.(`Failed to delete project: ${error.message || 'Unknown error'}`, 'error');
        } finally {
            setLoading(false);
            setIsDeleting(false);
            setShowDeleteConfirm(false);
            setProjectToDelete(null);
        }
    };

    const getRoleBadge = (role) => {
        const displayRole = role === 'employee' ? 'consultant' : role;
        const styles = {
            manager: { bg: '#fef3c7', color: '#b45309' },
            team_lead: { bg: '#dbeafe', color: '#1d4ed8' },
            consultant: { bg: '#f3f4f6', color: '#374151' }
        };
        return styles[displayRole] || styles.consultant;
    };

    const getStatusBadge = (status) => {
        const styles = {
            active: { bg: '#dcfce7', color: '#166534', icon: CheckCircle },
            completed: { bg: '#dbeafe', color: '#1e40af', icon: CheckCircle },
            deactivated: { bg: '#f3f4f6', color: '#6b7280', icon: XCircle }
        };
        return styles[status?.toLowerCase()] || styles.active;
    };

    if (loading) {
        return <div style={{ padding: '40px', textAlign: 'center' }}>Loading projects...</div>;
    }

    return (
        <div style={{ display: 'flex', gap: '24px', height: 'calc(100vh - 120px)' }}>
            {/* Projects List */}
            <div style={{ width: '280px', backgroundColor: 'var(--surface)', borderRadius: '16px', border: '1px solid var(--border)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FolderOpen size={18} /> Projects
                    </h3>
                    <button onClick={() => setShowProjectWizard(true)} style={{ background: '#8b5cf6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: 'white' }}>
                        <Plus size={18} />
                    </button>
                </div>
                <div style={{ flex: 1, overflowY: 'auto' }}>
                    {projects.map(project => (
                        <div key={project.id} onClick={() => { setSelectedProject(project); fetchProjectMembers(project.id); }}
                            style={{
                                padding: '14px 16px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                                backgroundColor: selectedProject?.id === project.id ? '#ede9fe' : 'transparent',
                                borderLeft: selectedProject?.id === project.id ? '3px solid #8b5cf6' : '3px solid transparent'
                            }}>
                            <div style={{ fontWeight: 600 }}>{project.name}</div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                                <div style={{
                                    fontSize: '0.75rem',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    backgroundColor: getStatusBadge(project.status).bg,
                                    color: getStatusBadge(project.status).color,
                                    fontWeight: 600,
                                    textTransform: 'capitalize',
                                    display: 'inline-block'
                                }}>
                                    {project.status || 'active'}
                                </div>
                                {deleteMode && (
                                    <button
                                        onClick={(e) => handleDeleteProject(project.id, e)}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#fecaca'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = '#fee2e2'}
                                        style={{
                                            border: 'none',
                                            background: '#fee2e2',
                                            color: '#ef4444',
                                            borderRadius: '6px',
                                            padding: '6px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            transition: 'all 0.2s ease',
                                            boxShadow: '0 2px 4px rgba(239, 68, 68, 0.1)'
                                        }}
                                        title="Delete Project"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Custom Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2000,
                    backdropFilter: 'blur(4px)'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: '20px',
                        padding: '32px',
                        width: '100%',
                        maxWidth: '450px',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                        textAlign: 'center'
                    }}>
                        <div style={{
                            width: '64px',
                            height: '64px',
                            borderRadius: '50%',
                            backgroundColor: '#fee2e2',
                            color: '#ef4444',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 20px'
                        }}>
                            <Trash2 size={32} />
                        </div>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px' }}>Delete Project?</h3>
                        <p style={{ color: '#64748b', marginBottom: '24px', lineHeight: '1.5' }}>
                            Are you sure you want to delete <strong>{projectToDelete?.name}</strong>? This action will permanently remove all associated tasks, members, and documents.
                        </p>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                onClick={() => { setShowDeleteConfirm(false); setProjectToDelete(null); }}
                                disabled={isDeleting}
                                style={{
                                    flex: 1,
                                    padding: '12px',
                                    borderRadius: '12px',
                                    border: '1px solid #e2e8f0',
                                    backgroundColor: 'white',
                                    color: '#64748b',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDeleteProject}
                                disabled={isDeleting}
                                style={{
                                    flex: 1,
                                    padding: '12px',
                                    borderRadius: '12px',
                                    border: 'none',
                                    backgroundColor: '#ef4444',
                                    color: 'white',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px'
                                }}
                            >
                                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Project Members */}
            <div style={{ flex: 1, backgroundColor: 'var(--surface)', borderRadius: '16px', border: '1px solid var(--border)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {selectedProject ? (
                    <>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{selectedProject.name}</h2>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{projectMembers.length} members</p>
                            </div>
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                <select
                                    value={selectedProject.status || 'active'}
                                    onChange={(e) => updateProjectStatus(selectedProject.id, e.target.value)}
                                    style={{
                                        padding: '10px 16px',
                                        borderRadius: '10px',
                                        border: '2px solid var(--border)',
                                        backgroundColor: getStatusBadge(selectedProject.status).bg,
                                        color: getStatusBadge(selectedProject.status).color,
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        fontSize: '0.9rem',
                                        textTransform: 'capitalize'
                                    }}
                                >
                                    <option value="active">Active</option>
                                    <option value="completed">Completed</option>
                                    <option value="deactivated">Deactivated</option>
                                </select>
                                <button
                                    onClick={() => setDeleteMode(!deleteMode)}
                                    style={{
                                        padding: '10px 16px',
                                        borderRadius: '10px',
                                        border: deleteMode ? '2px solid #ef4444' : '2px solid var(--border)',
                                        backgroundColor: deleteMode ? '#fee2e2' : 'var(--background)',
                                        color: deleteMode ? '#ef4444' : 'var(--text-primary)',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        fontSize: '0.9rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}
                                >
                                    <Trash2 size={16} />
                                    {deleteMode ? 'Done' : 'Delete Project'}
                                </button>
                            </div>
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
                            {projectMembers.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                                    <Users size={48} style={{ marginBottom: '12px', opacity: 0.5 }} />
                                    <p>No members yet. Use the project wizard to staff your project.</p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {projectMembers.map(member => {
                                        const badge = getRoleBadge(member.role);
                                        return (
                                            <div key={member.id} style={{
                                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                padding: '14px 16px', backgroundColor: 'var(--background)', borderRadius: '12px', border: '1px solid var(--border)'
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 }}>
                                                        {member.profiles?.full_name?.charAt(0) || '?'}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: 600 }}>{member.profiles?.full_name || 'Unknown'}</div>
                                                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{member.profiles?.email}</div>
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <select
                                                        value={member.role === 'employee' ? 'consultant' : (member.role?.toLowerCase() || 'consultant')}
                                                        onChange={(e) => updateMemberRole(member, e.target.value)}
                                                        style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: badge.bg, color: badge.color, fontWeight: 600, cursor: 'pointer' }}
                                                    >
                                                        <option value="consultant">Consultant</option>
                                                        <option value="team_lead">Team Lead</option>
                                                        <option value="manager">Manager</option>
                                                    </select>
                                                    <button onClick={() => removeMember(member.id)} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #fee2e2', backgroundColor: '#fff', cursor: 'pointer', color: '#ef4444' }}>
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                        Select a project to manage members
                    </div>
                )}
            </div>

            <ProjectWizard
                isOpen={showProjectWizard}
                onClose={() => setShowProjectWizard(false)}
                onComplete={() => {
                    fetchProjects();
                    setShowProjectWizard(false);
                }}
                addToast={addToast}
            />
        </div>
    );
};

export default ProjectManagement;
