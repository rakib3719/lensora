export interface QueryBuildResult {
  where?: Record<string, unknown>;
  orderBy?: Record<string, 'asc' | 'desc'>;
  skip?: number;
  take?: number;
}

export class QueryBuilder {
  private readonly prismaArgs: QueryBuildResult = {};
  private readonly query: Record<string, unknown>;

  constructor(query: Record<string, unknown>) {
    this.query = query;
    this.prismaArgs.where = {};
  }

  search(searchableFields: readonly string[]): this {
    const searchTerm = this.query.searchTerm;
    if (typeof searchTerm === 'string' && searchTerm.trim().length > 0) {
      const term = searchTerm.trim();
      this.prismaArgs.where = {
        ...this.prismaArgs.where,
        OR: searchableFields.map((field) => ({
          [field]: {
            contains: term,
            mode: 'insensitive'
          }
        }))
      };
    }
    return this;
  }

  filter(allowedFields?: readonly string[]): this {
    const excludeFields = new Set(['searchTerm', 'page', 'limit', 'sortBy', 'sortOrder']);
    const whereObj: Record<string, unknown> = { ...(this.prismaArgs.where ?? {}) };

    for (const [key, value] of Object.entries(this.query)) {
      if (excludeFields.has(key) || value === undefined || value === '') {
        continue;
      }
      if (allowedFields && !allowedFields.includes(key)) {
        continue;
      }
      whereObj[key] = value;
    }

    this.prismaArgs.where = Object.keys(whereObj).length > 0 ? whereObj : undefined;
    return this;
  }

  sort(allowedSortFields: readonly string[] = ['createdAt'], defaultSortBy = 'createdAt'): this {
    const requestedSortBy =
      typeof this.query.sortBy === 'string' && allowedSortFields.includes(this.query.sortBy)
        ? this.query.sortBy
        : defaultSortBy;

    const requestedOrder = this.query.sortOrder === 'asc' ? 'asc' : 'desc';

    this.prismaArgs.orderBy = {
      [requestedSortBy]: requestedOrder
    };
    return this;
  }

  paginate(maxLimit = 100): this {
    const rawPage = Number(this.query.page);
    const rawLimit = Number(this.query.limit);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : 10;

    this.prismaArgs.skip = (page - 1) * limit;
    this.prismaArgs.take = limit;
    return this;
  }

  build(): QueryBuildResult {
    if (this.prismaArgs.where && Object.keys(this.prismaArgs.where).length === 0) {
      delete this.prismaArgs.where;
    }
    return this.prismaArgs;
  }
}
