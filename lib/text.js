// Compares typed Vietnamese without marks, capitals or extra spaces: "Ca Ngua" = "cá ngựa".
export const plain = (s) => String(s ?? '').normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
