# Tools reference

Every tool in this server is a read-only lookup against the external turath.io
API, routed through the [`turath-sdk`](https://www.npmjs.com/package/turath-sdk)
package. All tools declare the same annotation block:

```json
{ "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": true }
```

Every successful response is wrapped in a `source` block for attribution:

```json
{
  "source": { "provider": "turath", "url": "https://api.turath.io/..." },
  "...": "..."
}
```

Failed lookups (missing author/book/page) return an MCP tool error:

```json
{ "isError": true, "content": [{ "type": "text", "text": "{\"error\":\"Book 147927, page 5 not found\"}" }] }
```

## `get_author`

Fetch the biography metadata for an author by numeric ID.

**Arguments**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `integer` | yes | Unique identifier of the author. |

**Response** — the author's biography, normalized into the SDK's `{ info }` shape:

```json
{
  "source": { "provider": "turath", "url": "https://api.turath.io/author?id=44&ver=3" },
  "info": "النووي (٦٣١ - ٦٧٦ هـ = ١٢٣٣ - ١٢٧٧ م) ..."
}
```

**Example**

```json
{ "name": "get_author", "arguments": { "id": 44 } }
```

**Errors** — `Author {id} not found` when the author does not exist.

## `get_book_info`

Fetch high-level book metadata and structural indexes (headings, page map,
volume bounds) by book ID.

**Arguments**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `integer` | yes | Unique identifier of the book. |

**Response**

```json
{
  "source": { "provider": "turath", "url": "https://api.turath.io/book?id=147927&include=indexes&ver=3" },
  "indexes": {
    "volumes": ["1"],
    "headings": [{ "level": 1, "page": 2, "title": "تقديم مصطفى العدوي" }],
    "page_headings": { "2": [1] },
    "page_map": ["1,1", "1,67"],
    "print_pg_to_pg": { "1,1": 1 },
    "volume_bounds": { "1": [1, 67] },
    "non_author": []
  },
  "meta": {
    "id": 147927,
    "name": "الأربعون النووية مع زيادات ابن رجب",
    "author_id": 44,
    "cat_id": 6,
    "type": 5,
    "printed": 3,
    "version": "1.0",
    "info": "الكتاب: الأربعون النووية (مع زيادات ابن رجب رحمهما الله) ...",
    "info_long": "",
    "author_page_start": 1,
    "date_built": 1686885098
  }
}
```

**Example**

```json
{ "name": "get_book_info", "arguments": { "id": 147927 } }
```

## `get_book_file`

Retrieve the full JSON dump for a book — metadata, indexes, generated indexes,
and **all rendered pages**. Payloads can be large (a few hundred pages), so use
`get_page` when you only need one page.

**Arguments**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `integer` | yes | Unique identifier of the book. |

**Response** — the full `BookFile` object:

```json
{
  "source": { "provider": "turath", "url": "https://files.turath.io/books/17616.json" },
  "meta": { "id": 17616, "name": "مختصر صحيح مسلم للمنذري ت الألباني", "size": 2792659, "has_pdf": true, "..." : "..." },
  "indexes": { "headings": [], "volumes": ["1", "2"], "..." : "..." },
  "indexes_generated": { "hadith_max": "2176", "..." : "..." },
  "pages": [ { "page": 87, "text": "...", "vol": "1" } ]
}
```

**Example**

```json
{ "name": "get_book_file", "arguments": { "id": 17616 } }
```

**Errors** — `Book {id} not found` when the static file is unavailable on the
turath.io file CDN (`files.turath.io`).

## `get_page`

Load one parsed page from a book by book ID and page number, including its
text and attribution metadata.

**Arguments**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `book_id` | `integer` | yes | Unique identifier of the book. |
| `page_number` | `integer` | yes | The page number to retrieve. |

**Response**

```json
{
  "source": { "provider": "turath", "url": "https://api.turath.io/page?book_id=17616&pg=141&ver=3" },
  "meta": {
    "headings": ["كتاب الجنائز", "باب: في التكبير على الجنازة"],
    "page_id": 141,
    "page": 128,
    "vol": "1",
    "book_name": "مختصر صحيح مسلم للمنذري ت الألباني",
    "author_name": "عبد العظيم المنذري"
  },
  "text": "<span data-type=\"title\" id=toc-427>باب: الإسراع بالجنازة ..."
}
```

**Example**

```json
{ "name": "get_page", "arguments": { "book_id": 17616, "page_number": 141 } }
```

**Errors** — `Book {bookId}, page {pageNumber} not found` when the page does
not exist.

## `search`

Search the turath.io catalog with a query string and optional filters.

**Arguments**

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `query` | `string` | yes | The search query string. |
| `author` | `integer` | no | Filter results to a specific author ID. |
| `book` | `integer` | no | Restrict matches to a single book ID. |
| `category` | `integer` | no | Filter by category identifier (e.g. `6` = hadith). |
| `page` | `integer` | no | Specific page of results when paginating. |
| `precision` | `integer` | no | Pass-through precision flag used by the API. |
| `sortField` | `enum: "page_id"` | no | Ordering strategy (currently only `page_id`). |

**Response**

```json
{
  "source": { "provider": "turath", "url": "https://api.turath.io/search?cat_id=4&q=...&ver=3" },
  "count": 1365,
  "data": [
    {
      "book_id": 2176,
      "cat_id": 4,
      "author_id": 51,
      "meta": {
        "headings": [],
        "page_id": 555,
        "page": 601,
        "vol": "2",
        "book_name": "نواسخ القرآن = ناسخ القرآن ومنسوخه ت المليباري",
        "author_name": "ابن الجوزي"
      },
      "snip": "…",
      "text": "…"
    }
  ]
}
```

**Example**

```json
{ "name": "search", "arguments": { "query": "مُجَاهِدٌ وَعِكْرِمَةُ", "category": 4 } }
```

**Errors** — a missing `query` is rejected by schema validation (tool error);
upstream failures surface their message.
