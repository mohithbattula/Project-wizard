
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function forceDeleteProject() {
    const projectName = 'test project';
    console.log(`Starting force delete for: "${projectName}"`);

    // 1. Find the project
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('*')
        .ilike('name', projectName); // Use ilike for case-insensitive match

    if (pError) {
        console.error('Error finding project:', pError);
        return;
    }

    if (!projects || projects.length === 0) {
        console.log(`No project found with name "${projectName}"`);
        // Try searching for variations
        const { data: allProjects } = await supabase.from('projects').select('id, name');
        console.log('Available projects:', allProjects.map(p => p.name).join(', '));
        return;
    }

    for (const project of projects) {
        console.log(`Deleting project: ${project.name} (ID: ${project.id})`);
        const projectId = project.id;

        // --- STEP A: Unlink Profiles ---
        console.log('- Unlinking profiles...');
        const { error: profError } = await supabase
            .from('profiles')
            .update({ team_id: null })
            .eq('team_id', projectId);
        if (profError) console.error('  Error unlinking profiles:', profError.message);

        // --- STEP B: Handle Tasks & Sub-dependencies ---
        // Get all task IDs first
        console.log('- Fetching associated tasks...');
        const { data: tasks, error: tasksFetchError } = await supabase
            .from('tasks')
            .select('id')
            .eq('project_id', projectId);

        if (tasksFetchError) console.error('  Error fetching tasks:', tasksFetchError.message);

        if (tasks && tasks.length > 0) {
            const taskIds = tasks.map(t => t.id);
            console.log(`  Found ${taskIds.length} tasks. Cleaning up task dependencies...`);

            // Delete Time Logs
            const { error: tlError } = await supabase.from('time_logs').delete().in('task_id', taskIds);
            if (tlError) console.error('  Error deleting time_logs:', tlError.message);
            else console.log('  - Deleted time_logs');

            // Delete Task History (try both names)
            const { error: thError } = await supabase.from('task_history').delete().in('task_id', taskIds);
            if (thError && thError.code !== '42P01') console.error('  Error deleting task_history:', thError.message); // Ignore undefined table

            const { error: tlhError } = await supabase.from('task_lifecycle_history').delete().in('task_id', taskIds);
            if (tlhError && tlhError.code !== '42P01') console.error('  Error deleting task_lifecycle_history:', tlhError.message);
            else console.log('  - Deleted history records');

            // Delete Notifications related to tasks (optional, but good practice if linked)
            // Not standard, usually not constrained.

            // Delete Tasks
            const { error: tDeleteError } = await supabase.from('tasks').delete().in('id', taskIds);
            if (tDeleteError) console.error('  Error deleting tasks:', tDeleteError.message);
            else console.log(`  - Deleted ${taskIds.length} tasks`);
        } else {
            console.log('  No tasks found.');
        }

        // --- STEP C: Delete Project Members ---
        console.log('- Deleting project members...');
        const { error: pmError } = await supabase.from('project_members').delete().eq('project_id', projectId);
        if (pmError) console.error('  Error deleting project_members:', pmError.message);

        // --- STEP D: Delete Team Members ---
        console.log('- Deleting team members...');
        const { error: tmError } = await supabase.from('team_members').delete().eq('team_id', projectId);
        if (tmError) console.error('  Error deleting team_members:', tmError.message);

        // --- STEP E: Delete Project Documents ---
        console.log('- Deleting project documents...');
        const { error: pdError } = await supabase.from('project_documents').delete().eq('project_id', projectId);
        if (pdError) console.error('  Error deleting project_documents:', pdError.message);

        // --- STEP F: Delete Project ---
        console.log('- Deleting project record...');
        const { error: pDeleteError } = await supabase.from('projects').delete().eq('id', projectId);
        if (pDeleteError) {
            console.error('  FATAL: Could not delete project:', pDeleteError.message);
            console.error('  Details:', pDeleteError);
        } else {
            console.log(`SUCCESS: Project "${project.name}" deleted.`);
        }
    }
}

forceDeleteProject();
