// Supabase: URL і anon key. Anon key призначений для клієнта і захищений RLS,
// тому його нормально тримати в репозиторії. Service role key сюди НІКОЛИ не класти.
// Поки поля порожні, трекер зберігає стан у localStorage браузера.

export const SUPABASE_URL = 'https://akyrsczkmggmftkbjbwn.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_bfxW6iabzYvxUvEeEOsE6A_C87bYyk2';

// Ідентифікатор дошки. Береться з хеша адреси (#b=<id>), інакше 'vodabox-cherkasy'.
// Дозволяє тримати кілька точок у одній базі.
export const DEFAULT_BOARD = 'vodabox-cherkasy';

export const TABLE_TASKS = 'vodabox_task_state';
export const TABLE_SETTINGS = 'vodabox_settings';
