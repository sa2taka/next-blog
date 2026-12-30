/** 一覧の N ページ目の URL。1 ページ目は、一覧の URL そのものになる。 */
export const listPageUrl = (listUrl: string, pageNumber: number): string =>
  pageNumber === 1 ? listUrl : `${listUrl}page/${pageNumber}/`;

type PaginatedPath = { params: { page: string | undefined } };

/**
 * [...page].astro で paginate() が返すパスを、listPageUrl の URL に出力させる。
 * paginate() だけでは、2 ページ目以降が page/ の付かない URL になる。
 */
export const placeUnderPageDirectory = <Path extends PaginatedPath>(
  paths: Path[]
): Path[] =>
  paths.map((path) => ({
    ...path,
    params: {
      ...path.params,
      page: path.params.page && `page/${path.params.page}`,
    },
  }));
