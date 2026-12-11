/** PostgREST returns at most this many rows per request (Supabase's default "max rows"). */
export const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads every row of a query, a page at a time.
 * The query must have a unique final sort key (such as `id`), or rows that tie at a page
 * boundary can be skipped or returned twice.
 */
export async function fetchAllPages<T>(page: (from: number, to: number) => Page<T>, what = "rows"): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await page(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(`Couldn't load ${what}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}
