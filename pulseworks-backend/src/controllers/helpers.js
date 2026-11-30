export const toSort = (sort) => ({ [sort.replace(/^-/, "")]: sort.startsWith("-") ? -1 : 1, _id: 1 }); // _id: stable paging
export const pageMeta = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });
