import { api } from "./client";

export type Variant = {
  id: string;
  pack_size_g: number;
  price_inr: string;
  stock_qty: number;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  grade: string;
  description: string;
  image_url: string;
  variants: Variant[];
};

export const catalogApi = {
  list: () => api<Product[]>("/catalog/products", { anonymous: true }),
  get: (sku: string) =>
    api<Product>(`/catalog/products/${encodeURIComponent(sku)}`, { anonymous: true }),
};
