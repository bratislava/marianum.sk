/**
 * The indexes that are used in search are stored in one shared index. This wraps them to have a unified way for search
 * and easily unwrappable structure to be used separately.
 */
const wrapSearchIndexEntry = (type: string, data: any) => {
  // Remove when https://github.com/meilisearch/strapi-plugin-meilisearch/pull/554 merged
  const newData = { ...data }
  delete newData.createdBy
  delete newData.updatedBy

  return {
    type,
    id: data.id, // must be present to work correctly
    // documentId must also be present at the top level: strapi-plugin-meilisearch's own
    // addCollectionNamePrefix step reads entry.documentId (not entry[type].documentId) to
    // build the record's Meilisearch id and to decide whether to index the entry at all.
    // Without this, every entry silently fails that check and is dropped from every sync.
    documentId: data.documentId,
    locale: data.locale,
    // [type] is used instead of "data", to avoid  naming clashes of filterable / sortable / searchable attributes
    [type]: newData,
  }
}

// Because a bug in Meilisearch shared index, only the last added entity's settings are used and the old ones are overwritten
// instead of merging. Therefore, for all entities we must provide shared settings.
const searchIndexSettings = {
  searchableAttributes: [
    // Page
    'page.title',
    // Branch
    'branch.title',
    // Article
    'article.title',
    // Bundle
    'bundle.title',
    // Cemetery
    'cemetery.title',
    // Asset
    'asset.title',
    // Managed Object
    'managed-object.title',
  ],
  filterableAttributes: [
    // All
    'type',
    // Page + branch + article + bundle + cemetery
    'locale',
    // Article
    'article.pressCategory.documentId',
    'article.newsCategory.documentId',
    'article.jobsCategory.documentId',
    // Cemetery
    'cemetery.cemeteryCategory.documentId',
    // Asset
    'asset.assetCategory.documentId',
    'asset.file.ext',
    // Managed Object
    'managed-object.managedObjectCategory.documentId',
  ],
  sortableAttributes: [
    // Article
    'article.publishedAtTimestamp',
    // Cemetery
    'cemetery.title',
    // Asset
    'asset.updatedAtTimestamp',
    // Managed Object
    'managed-object.title',
  ],
  pagination: {
    // https://docs.meilisearch.com/learn/advanced/known_limitations.html#maximum-number-of-results-per-search
    maxTotalHits: 100000,
  },
}

const config = {
  host: process.env.MEILISEARCH_HOST,
  apiKey: process.env.MEILISEARCH_ADMIN_API_KEY,
  page: {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) => wrapSearchIndexEntry('page', entry),
  },
  branch: {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) => wrapSearchIndexEntry('branch', entry),
  },
  article: {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) =>
      wrapSearchIndexEntry('article', {
        ...entry,
        // Meilisearch doesn't support filtering dates as ISO strings, therefore we convert it to UNIX timestamp to
        // use (number) filters.
        // `createdAt`, as in Strapi 5 `publishedAt` changes on every publish. Strapi introduced an attribute firstPublishedAt,
        // but right now it is still experimental. (https://docs.strapi.io/cms/features/draft-and-publish)
        publishedAtTimestamp: entry.createdAt ? new Date(entry.createdAt).getTime() : undefined,
      }),
  },
  bundle: {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) => wrapSearchIndexEntry('bundle', entry),
  },
  cemetery: {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) => wrapSearchIndexEntry('cemetery', entry),
  },
  debtor: {
    entriesQuery: {
      populate: ['cemetery', 'cemetery.localizations'],
    },
    settings: {
      filterableAttributes: ['cemetery.documentId'],
      searchableAttributes: ['firstName', 'lastName'],
      pagination: {
        // https://docs.meilisearch.com/learn/advanced/known_limitations.html#maximum-number-of-results-per-search
        maxTotalHits: 100000,
      },
    },
  },
  ceremony: {
    entriesQuery: {
      populate: ['cemetery', 'cemetery.localizations'],
    },
    settings: {
      filterableAttributes: ['cemetery.documentId', 'dateTimeTimestamp'],
      searchableAttributes: ['name'],
      sortableAttributes: ['dateTimeTimestamp'],
      pagination: {
        // https://docs.meilisearch.com/learn/advanced/known_limitations.html#maximum-number-of-results-per-search
        maxTotalHits: 100000,
      },
    },
    transformEntry({ entry }) {
      return {
        ...entry,
        // Meilisearch doesn't support filtering dates as ISO strings, therefore we convert it to UNIX timestamp to
        // use (number) filters.
        dateTimeTimestamp: entry.dateTime ? new Date(entry.dateTime).getTime() : undefined,
      }
    },
  },
  disclosure: {
    settings: {
      filterableAttributes: ['type'],
      searchableAttributes: [
        'internalInvoiceNumber',
        'invoiceNumberOrVariableSymbol',
        'orderNumber',
        'contractNumber',
        'description',
        'supplierName',
      ],
      sortableAttributes: ['publishedAtTimestamp'],
      pagination: {
        // https://docs.meilisearch.com/learn/advanced/known_limitations.html#maximum-number-of-results-per-search
        maxTotalHits: 1000000,
      },
    },
    transformEntry: ({ entry }) => {
      // The old imported entries are added later on, but we want to use their original published date, the newly
      // imported should use their Strapi creation date.
      const publishedAt = entry.publishedAtOverride ?? entry.createdAt

      return {
        ...entry,
        publishedAt,
        // Meilisearch doesn't support filtering dates as ISO strings, therefore we convert it to UNIX timestamp to
        // use (number) filters.
        publishedAtTimestamp: new Date(publishedAt).getTime(),
      }
    },
  },
  asset: {
    indexName: 'search_index',
    settings: searchIndexSettings,
    transformEntry: ({ entry }) =>
      wrapSearchIndexEntry('asset', {
        ...entry,
        // Meilisearch doesn't support filtering dates as ISO strings, therefore we convert it to UNIX timestamp to
        // use (number) filters.
        updatedAtTimestamp: entry.updatedAt ? new Date(entry.updatedAt).getTime() : undefined,
      }),
  },
  'managed-object': {
    indexName: 'search_index',
    entriesQuery: {
      locale: '*',
    },
    settings: searchIndexSettings,
    transformEntry: ({ entry }) => wrapSearchIndexEntry('managed-object', entry),
  },
}

export default config
