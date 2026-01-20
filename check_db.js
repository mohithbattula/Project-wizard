
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    console.log('--- Projects ---');
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('*');
    if (pError) console.error(pError);
    else console.log(JSON.stringify(projects, null, 2));

    console.log('\n--- Profiles (first 5) ---');
    const { data: profiles, error: uError } = await supabase
        .from('profiles')
        .select('id, full_name, org_id')
        .limit(5);
    if (uError) console.error(uError);
    else console.log(JSON.stringify(profiles, null, 2));
}

check();
