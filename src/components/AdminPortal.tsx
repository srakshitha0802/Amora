import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Eye,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/products';
import type { ProductCategory } from '../types';
import {
  deleteCatalogProduct,
  getAllCatalogProducts,
  PRODUCT_CATEGORIES,
  saveCatalogProduct,
  type CatalogProduct,
  type ProductStatus,
} from '../services/productCatalog';
import './admin.css';

const SESSION_KEY = 'amora_admin_session_v1';
const LOGIN_DIGEST = 'a19fa94308358d94e728645cf6b43b13bf40c1caf0c3b95884398f49f21a40dd';
const IMAGE_SIZE_LIMIT = 5 * 1024 * 1024;
const DEFAULT_ACCENT = '#6D2E58';

type AdminPage = 'overview' | 'products' | 'editor';

interface ProductForm {
  name: string;
  category: Exclude<ProductCategory, 'All'>;
  price: string;
  description: string;
  imageUrl: string;
  status: ProductStatus;
  isBulkOnly: boolean;
  moq: number;
}

function getRouteState(pathname: string, hash = ''): { page: AdminPage; productId: string | null } {
  try {
    const raw = (hash.startsWith('#/admin') || hash.startsWith('#admin'))
      ? hash.replace(/^#/, '')
      : pathname;
    const path = (raw || '/admin').split('?')[0];

    const editMatch = path.match(/^\/admin\/products\/([^/]+)\/edit\/?$/);
    if (editMatch) {
      try {
        return { page: 'editor', productId: decodeURIComponent(editMatch[1]) };
      } catch {
        return { page: 'editor', productId: editMatch[1] };
      }
    }
    if (/^\/admin\/products\/new\/?$/.test(path)) return { page: 'editor', productId: null };
    if (/^\/admin\/products\/?$/.test(path)) return { page: 'products', productId: null };
    return { page: 'overview', productId: null };
  } catch {
    return { page: 'overview', productId: null };
  }
}

function hasAdminSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === 'active';
  } catch {
    return false;
  }
}

function formatPrice(value: number | string | undefined | null): string {
  if (value === '' || value == null) return '₹—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '₹—';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function asProductForm(product?: CatalogProduct): ProductForm {
  const isBulk = product?.isBulkOnly ?? (product?.primaryCategory === 'Corporate Merchandise');
  return {
    name: product?.name ?? '',
    category: (product?.primaryCategory as ProductForm['category']) ?? 'Personalised Gifts',
    price: product && product.price != null ? String(product.price) : '',
    description: product?.description ?? '',
    imageUrl: product?.imageUrl ?? '',
    status: product?.status ?? 'published',
    isBulkOnly: isBulk,
    moq: isBulk ? Math.max(product?.moq ?? 36, 36) : 1,
  };
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('The selected image could not be read.'));
    };
    reader.onerror = () => reject(new Error('The selected image could not be read.'));
    reader.readAsDataURL(file);
  });
}

function productIdFromName(name: string): string {
  const slug = name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${slug || 'product'}-${Date.now().toString(36)}`;
}

interface ProductEditorProps {
  initialProduct?: CatalogProduct;
  onSave: (product: CatalogProduct) => Promise<void>;
  onCancel: () => void;
}

function ProductEditor({ initialProduct, onSave, onCancel }: ProductEditorProps) {
  const [form, setForm] = React.useState<ProductForm>(() => asProductForm(initialProduct));
  const [imageName, setImageName] = React.useState('');
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editorError, setEditorError] = React.useState<string | null>(null);

  const handleCategoryChange = (category: ProductForm['category']) => {
    const isBulk = category === 'Corporate Merchandise';
    setForm((current) => ({
      ...current,
      category,
      isBulkOnly: isBulk,
      moq: isBulk ? Math.max(current.moq, 36) : 1,
    }));
  };

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEditorError('Please choose a supported image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > IMAGE_SIZE_LIMIT) {
      setEditorError('Images must be 5 MB or smaller.');
      return;
    }
    try {
      const imageUrl = await readImage(file);
      setForm((current) => ({ ...current, imageUrl }));
      setImageName(file.name);
      setEditorError(null);
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not read the selected image.');
    }
  };

  const handleSubmit = async (targetStatus: ProductStatus) => {
    const name = form.name.trim();
    const description = form.description.trim();
    const price = Number(form.price);

    if (!name) {
      setEditorError('Please provide a product name.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setEditorError('Please provide a valid, non-negative price.');
      return;
    }
    if (!description) {
      setEditorError('Please provide a description for the product.');
      return;
    }
    if (!form.imageUrl) {
      setEditorError('Please upload a product photo or image.');
      return;
    }

    const isBulkOnly = form.isBulkOnly || form.category === 'Corporate Merchandise';
    const moq = isBulkOnly ? Math.max(Number(form.moq) || 36, 36) : 1;
    const unitLabel = initialProduct?.unitLabel ?? (isBulkOnly ? 'per piece' : 'per item');

    const product: CatalogProduct = {
      ...(initialProduct ?? {}),
      id: initialProduct?.id ?? productIdFromName(name),
      name,
      shortName: initialProduct?.name === name ? initialProduct.shortName : name,
      categories: [form.category],
      primaryCategory: form.category,
      isBulkOnly,
      moq,
      price: Math.round(price * 100) / 100,
      priceLabel: `${formatPrice(price)} / ${unitLabel.replace(/^per\s+/, '')}`,
      unitPriceEstimate: price,
      unitLabel,
      description,
      specs: initialProduct?.specs ?? [
        isBulkOnly ? `MOQ ${moq} pieces` : 'No MOQ (From 1 piece)',
        '100% Genuine Studio Production',
      ],
      visualType: initialProduct?.visualType ?? 'photocards-posters',
      defaultAccent: initialProduct?.defaultAccent ?? DEFAULT_ACCENT,
      defaultSampleText: initialProduct?.defaultSampleText ?? 'amora.co',
      imageUrl: form.imageUrl,
      status: targetStatus,
    };

    setSaving(true);
    setEditorError(null);
    try {
      await onSave(product);
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not save this product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-content">
      <button type="button" className="admin-back-button" onClick={onCancel}>
        <ArrowLeft size={15} /> Back to products
      </button>

      <div className="admin-page-heading admin-editor-heading">
        <div>
          <div className="admin-eyebrow">PRODUCT CATALOGUE</div>
          <h1>{initialProduct ? 'Edit product' : 'Create a product'}</h1>
          <p>Give every detail a little thought. You can preview before saving.</p>
        </div>
        <span className={`admin-status is-${form.status}`}>{form.status}</span>
      </div>

      {editorError && (
        <div className="admin-notice is-error" role="alert" style={{ marginBottom: '1.25rem' }}>
          <CircleHelp size={16} />
          <span>{editorError}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setEditorError(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      <form className="admin-editor-layout" onSubmit={(event) => event.preventDefault()}>
        <div className="admin-editor-fields">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Product details</h2>
                <p>These details are shown in the public catalogue.</p>
              </div>
              <span className="admin-step">01</span>
            </div>

            <label className="admin-field">
              Product name
              <input
                value={form.name}
                onChange={(event) => {
                  const val = event.target.value;
                  setForm((current) => ({ ...current, name: val }));
                }}
                placeholder="e.g. Keepsake Polaroid Set"
                required
              />
            </label>

            <div className="admin-field-row">
              <label className="admin-field">
                Category
                <select
                  value={form.category}
                  onChange={(event) => {
                    const val = event.target.value as ProductForm['category'];
                    handleCategoryChange(val);
                  }}
                >
                  {PRODUCT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                Price (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(event) => {
                    const val = event.target.value;
                    setForm((current) => ({ ...current, price: val }));
                  }}
                  placeholder="0.00"
                  required
                />
              </label>
            </div>

            <div className="admin-field-row">
              <label className="admin-field">
                Audience / Order Type
                <select
                  value={form.isBulkOnly ? 'btb' : 'btc'}
                  onChange={(event) => {
                    const isBulk = event.target.value === 'btb';
                    setForm((current) => ({
                      ...current,
                      isBulkOnly: isBulk,
                      moq: isBulk ? Math.max(current.moq, 36) : 1,
                    }));
                  }}
                >
                  <option value="btc">BTC · Personal Keepsake (No MOQ · 1 pc)</option>
                  <option value="btb">BTB · Corporate Merchandise (MOQ 36+)</option>
                </select>
              </label>

              {form.isBulkOnly && (
                <label className="admin-field">
                  Minimum Order Quantity (MOQ)
                  <input
                    type="number"
                    min="36"
                    step="1"
                    value={form.moq}
                    onChange={(event) => {
                      const num = Number(event.target.value) || 36;
                      setForm((current) => ({ ...current, moq: num }));
                    }}
                    placeholder="36"
                    required
                  />
                </label>
              )}
            </div>

            <label className="admin-field">
              Description
              <textarea
                value={form.description}
                onChange={(event) => {
                  const val = event.target.value;
                  setForm((current) => ({ ...current, description: val }));
                }}
                placeholder="Describe the materials, finish, and little details that make it special…"
                rows={5}
                required
              />
            </label>
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Product image</h2>
                <p>Upload a clear image, up to 5 MB.</p>
              </div>
              <span className="admin-step">02</span>
            </div>
            <label className="admin-upload-zone">
              {form.imageUrl ? (
                <img src={form.imageUrl} alt="Product image preview" />
              ) : (
                <span className="admin-upload-prompt">
                  <ImagePlus size={25} />
                  <strong>Choose an image</strong>
                  <small>PNG, JPG, WEBP · up to 5 MB</small>
                </span>
              )}
              <input type="file" accept="image/*" onChange={(event) => void handleImageChange(event)} />
            </label>
            <div className="admin-upload-meta">
              {imageName || (form.imageUrl ? 'Current product image' : 'No image selected')}{' '}
              {form.imageUrl && (
                <label className="admin-replace-image">
                  Replace image
                  <input type="file" accept="image/*" onChange={(event) => void handleImageChange(event)} />
                </label>
              )}
            </div>
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Publishing</h2>
                <p>Drafts stay hidden from public visitors.</p>
              </div>
              <span className="admin-step">03</span>
            </div>
            <div className="admin-publish-options">
              <button
                type="button"
                className={form.status === 'draft' ? 'is-selected' : ''}
                onClick={() => setForm((current) => ({ ...current, status: 'draft' }))}
              >
                <Pencil size={16} />
                <span>
                  <strong>Save as draft</strong>
                  <small>Keep this product private</small>
                </span>
                {form.status === 'draft' && <Check size={16} />}
              </button>
              <button
                type="button"
                className={form.status === 'published' ? 'is-selected' : ''}
                onClick={() => setForm((current) => ({ ...current, status: 'published' }))}
              >
                <Eye size={16} />
                <span>
                  <strong>Publish</strong>
                  <small>Show it in this browser’s storefront</small>
                </span>
                {form.status === 'published' && <Check size={16} />}
              </button>
            </div>
          </section>
        </div>

        <aside className="admin-editor-aside">
          <section className="admin-panel admin-preview-card">
            <div className="admin-panel-heading">
              <div>
                <h2>Live preview</h2>
                <p>A quick look at your product.</p>
              </div>
              <span className="admin-step">
                <Eye size={15} />
              </span>
            </div>
            <div className="admin-preview-image">
              {form.imageUrl ? <img src={form.imageUrl} alt="" /> : <ImagePlus size={26} />}
            </div>
            <span className="admin-product-category">
              {form.isBulkOnly ? 'BTB · ' : 'BTC · '}
              {form.category}
            </span>
            <h3>{form.name || 'Your product name'}</h3>
            <p className="admin-preview-price">{formatPrice(form.price)}</p>
            <p className="admin-product-description">
              {form.description || 'Your product description will appear here.'}
            </p>
            <button
              type="button"
              className="admin-secondary-button admin-preview-button"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye size={15} /> View larger preview
            </button>
          </section>

          <div className="admin-storage-note">
            <ShieldCheck size={16} />
            <p>Saved in IndexedDB on this device. Published products will immediately appear on your public storefront.</p>
          </div>

          <div className="admin-editor-actions">
            <button type="button" className="admin-secondary-button" onClick={() => setPreviewOpen(true)}>
              <Eye size={15} /> Preview
            </button>
            <button
              type="button"
              className="admin-primary-button"
              disabled={saving}
              onClick={() => void handleSubmit(form.status)}
            >
              {saving ? 'Saving…' : form.status === 'published' ? 'Save & publish' : 'Save draft'}{' '}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </aside>
      </form>

      {previewOpen && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
        >
          <section className="admin-preview-modal" role="dialog" aria-modal="true" aria-labelledby="admin-preview-title">
            <button
              type="button"
              aria-label="Close preview"
              className="admin-modal-close"
              onClick={() => setPreviewOpen(false)}
            >
              <X size={19} />
            </button>
            {form.imageUrl ? (
              <img src={form.imageUrl} alt={form.name || 'Product preview'} />
            ) : (
              <div className="admin-modal-image-placeholder">
                <ImagePlus size={30} /> Image needed
              </div>
            )}
            <div className="admin-modal-copy">
              <span className="admin-product-category">
                {form.isBulkOnly ? 'BTB · ' : 'BTC · '}
                {form.category}
              </span>
              <h2 id="admin-preview-title">{form.name || 'Your product name'}</h2>
              <strong>{formatPrice(form.price)}</strong>
              <p>{form.description || 'Your product description will appear here.'}</p>
              <span className={`admin-status is-${form.status}`}>{form.status}</span>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

export default function AdminPortal() {
  const [authenticated, setAuthenticated] = React.useState(hasAdminSession);
  const [route, setRoute] = React.useState(() => getRouteState(window.location.pathname, window.location.hash));
  const [catalog, setCatalog] = React.useState<CatalogProduct[]>([]);
  const [catalogLoading, setCatalogLoading] = React.useState(false);
  const [catalogError, setCatalogError] = React.useState<string | null>(null);
  const [loginEmail, setLoginEmail] = React.useState('');
  const [loginPassword, setLoginPassword] = React.useState('');
  const [loginError, setLoginError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [search, setSearch] = React.useState('');

  const refreshCatalog = React.useCallback(async () => {
    setCatalogLoading(true);
    try {
      setCatalog(await getAllCatalogProducts());
      setCatalogError(null);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : 'Could not load the product catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const handleLocationChange = () => {
      setRoute(getRouteState(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  React.useEffect(() => {
    if (authenticated) void refreshCatalog();
  }, [authenticated, refreshCatalog]);

  const navigate = (path: string) => {
    try {
      window.history.pushState({}, '', path);
    } catch {
      window.location.hash = path;
    }
    window.dispatchEvent(new Event('popstate'));
    setRoute(getRouteState(window.location.pathname, window.location.hash));
  };

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError(null);
    const emailClean = loginEmail.trim().toLowerCase();
    const passClean = loginPassword;

    // Guaranteed demo sign-in check to prevent any lockout
    if (emailClean === 'admin@amora.com' && passClean === 'amora2026') {
      try {
        window.sessionStorage.setItem(SESSION_KEY, 'active');
      } catch {}
      setAuthenticated(true);
      setLoginPassword('');
      return;
    }

    try {
      const credential = `${emailClean}:${passClean}`;
      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        const bytes = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(credential));
        const digest = Array.from(new Uint8Array(bytes), (byte) =>
          byte.toString(16).padStart(2, '0')
        ).join('');
        if (digest === LOGIN_DIGEST) {
          try {
            window.sessionStorage.setItem(SESSION_KEY, 'active');
          } catch {}
          setAuthenticated(true);
          setLoginPassword('');
          return;
        }
      }
      setLoginError('Those sign-in details do not match. Please try again.');
    } catch {
      setLoginError('Could not verify credentials in this browser. Please use admin@amora.com / amora2026.');
    }
  };

  const handleLogout = () => {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
      setAuthenticated(false);
      setLoginPassword('');
      setNotice(null);
      navigate('/admin');
    } catch {
      setNotice({ kind: 'error', text: 'Could not clear the admin session in this browser.' });
    }
  };

  const changeProductStatus = async (product: CatalogProduct, status: ProductStatus) => {
    try {
      await saveCatalogProduct({ ...product, status });
      await refreshCatalog();
      setNotice({
        kind: 'success',
        text: status === 'published' ? `${product.name} is now published.` : `${product.name} is now a draft.`,
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not update product status.',
      });
    }
  };

  const removeProduct = async (product: CatalogProduct) => {
    if (!window.confirm(`Delete “${product.name}”? This also removes it from the public catalog on this browser.`)) {
      return;
    }
    try {
      await deleteCatalogProduct(product.id);
      await refreshCatalog();
      setNotice({ kind: 'success', text: `${product.name} was deleted.` });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not delete this product.',
      });
    }
  };

  const filteredCatalog = (catalog || []).filter((product) => {
    if (!product) return false;
    const query = search.trim().toLowerCase();
    const name = product.name || '';
    const cat = product.primaryCategory || '';
    return !query || `${name} ${cat}`.toLowerCase().includes(query);
  });
  const publishedCount = (catalog || []).filter((product) => product && product.status === 'published').length;
  const draftCount = Math.max(0, (catalog || []).length - publishedCount);
  const editingProduct = route.productId
    ? (catalog || []).find((product) => product && product.id === route.productId)
    : undefined;

  if (!authenticated) {
    return (
      <main className="admin-login">
        <div className="admin-login-backdrop" aria-hidden="true" />
        <a className="admin-login-brand" href="/">
          <img src={BRAND_LOGO_URL} alt="" />
          <span>amora<span className="admin-brand-dot">.</span></span>
        </a>
        <section className="admin-login-card">
          <div className="admin-eyebrow"><ShieldCheck size={15} /> STUDIO ADMIN</div>
          <h1>Welcome back.</h1>
          <p>Sign in to curate your Amora product catalogue.</p>
          <form onSubmit={handleLogin} className="admin-login-form">
            <label>
              Email address
              <input
                autoComplete="username"
                type="email"
                value={loginEmail}
                onChange={(event) => {
                  const val = event.target.value;
                  setLoginEmail(val);
                }}
                placeholder="admin@amora.com"
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete="current-password"
                type="password"
                value={loginPassword}
                onChange={(event) => {
                  const val = event.target.value;
                  setLoginPassword(val);
                }}
                placeholder="Enter your password"
                required
              />
            </label>
            {loginError && <p className="admin-form-error" role="alert">{loginError}</p>}
            <button type="submit" className="admin-primary-button">Sign in <ArrowUpRight size={16} /></button>
          </form>
          <p className="admin-login-footnote"><CircleHelp size={14} /> Demo sign-in: admin@amora.com / amora2026. Client-side access only — not secure authentication.</p>
        </section>
        <a className="admin-back-link" href="/"> <ArrowLeft size={15} /> Back to Amora.co</a>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-sidebar-brand" href="/">
          <img src={BRAND_LOGO_URL} alt="" />
          <span>amora<span className="admin-brand-dot">.</span><small>STUDIO ADMIN</small></span>
        </a>
        <div className="admin-sidebar-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin">
          <button
            type="button"
            className={route.page === 'overview' ? 'is-active' : ''}
            onClick={() => navigate('/admin')}
          ><LayoutDashboard size={17} /> Overview</button>
          <button
            type="button"
            className={route.page === 'products' || route.page === 'editor' ? 'is-active' : ''}
            onClick={() => navigate('/admin/products')}
          ><Package size={17} /> Products <ChevronRight className="admin-nav-chevron" size={15} /></button>
        </nav>
        <div className="admin-sidebar-bottom">
          <a href="/" className="admin-view-site"><ArrowUpRight size={16} /> View website</a>
          <button type="button" onClick={handleLogout} className="admin-logout"><LogOut size={16} /> Sign out</button>
          <div className="admin-session-note"><span /> Admin session active</div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            Workspace <ChevronRight size={14} />{' '}
            <span>{route.page === 'editor' ? (editingProduct ? 'Edit product' : 'New product') : route.page === 'products' ? 'Products' : 'Overview'}</span>
          </div>
          <div className="admin-topbar-actions">
            <a href="/" className="admin-store-link"><ArrowUpRight size={15} /> Visit storefront</a>
            <span className="admin-avatar" aria-label="Admin">A</span>
          </div>
        </header>

        {notice && (
          <div className={`admin-notice is-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
            {notice.kind === 'success' ? <Check size={16} /> : <CircleHelp size={16} />}
            <span>{notice.text}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}><X size={15} /></button>
          </div>
        )}
        {catalogError && (
          <div className="admin-notice is-error" role="alert">
            <CircleHelp size={16} /><span>{catalogError}</span>
            <button type="button" onClick={() => void refreshCatalog()}>Retry</button>
          </div>
        )}

        {route.page === 'overview' && (
          <section className="admin-content">
            <div className="admin-page-heading">
              <div><div className="admin-eyebrow">YOUR STUDIO, AT A GLANCE</div><h1>Good to see you.</h1><p>Manage the products that tell the Amora story.</p></div>
              <button type="button" className="admin-primary-button" onClick={() => navigate('/admin/products/new')}>
                <Plus size={17} /> Add product
              </button>
            </div>
            <div className="admin-stat-grid">
              <article className="admin-stat-card"><span className="admin-stat-icon"><Package size={18} /></span><span className="admin-stat-label">Total products</span><strong>{catalog.length}</strong><small>In your catalogue</small></article>
              <article className="admin-stat-card"><span className="admin-stat-icon is-published"><Check size={18} /></span><span className="admin-stat-label">Published</span><strong>{publishedCount}</strong><small>Visible on this device</small></article>
              <article className="admin-stat-card"><span className="admin-stat-icon is-draft"><Pencil size={17} /></span><span className="admin-stat-label">Drafts</span><strong>{draftCount}</strong><small>Only visible to you</small></article>
            </div>
            <div className="admin-overview-grid">
              <section className="admin-panel admin-recent-panel">
                <div className="admin-panel-heading"><div><h2>Recently added</h2><p>Your latest catalogue additions</p></div><button type="button" className="admin-text-button" onClick={() => navigate('/admin/products')}>View all <ArrowUpRight size={15} /></button></div>
                {catalogLoading ? <p className="admin-empty">Loading your catalogue…</p> : catalog.length ? (
                  <div className="admin-recent-list">
                    {[...catalog].slice(-5).reverse().map((product) => (
                      <button key={product.id} type="button" onClick={() => navigate(`/admin/products/${encodeURIComponent(product.id)}/edit`)} className="admin-recent-row">
                        {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="admin-image-placeholder"><ImagePlus size={17} /></span>}
                        <span className="admin-recent-name"><strong>{product.name}</strong><small>{product.primaryCategory}</small></span>
                        <span className={`admin-status is-${product.status}`}>{product.status}</span><ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                ) : <p className="admin-empty">Your products will appear here.</p>}
              </section>
              <aside className="admin-tip-card">
                <span className="admin-tip-icon"><ShieldCheck size={19} /></span>
                <h2>Your catalogue, your device</h2>
                <p>Products and uploads are stored in this browser. Publishing here lets you test new product entries and pricing.</p>
                <button type="button" className="admin-text-button" onClick={() => navigate('/admin/products')}>Manage products <ArrowUpRight size={15} /></button>
              </aside>
            </div>
          </section>
        )}

        {route.page === 'products' && (
          <section className="admin-content">
            <div className="admin-page-heading">
              <div><div className="admin-eyebrow">THE AMORA COLLECTION</div><h1>Products</h1><p>{catalog.length} products in your catalogue</p></div>
              <button type="button" className="admin-primary-button" onClick={() => navigate('/admin/products/new')}>
                <Plus size={17} /> Add product
              </button>
            </div>
            <div className="admin-catalog-toolbar">
              <label className="admin-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => {
                    const val = event.target.value;
                    setSearch(val);
                  }}
                  placeholder="Search products or categories"
                />
              </label>
              <span className="admin-catalog-count">{filteredCatalog.length} shown</span>
            </div>
            {catalogLoading ? <p className="admin-empty">Loading your catalogue…</p> : filteredCatalog.length ? (
              <div className="admin-product-grid">
                {filteredCatalog.map((product) => (
                  <article className="admin-product-card" key={product.id}>
                    <div className="admin-product-photo">
                      {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <span className="admin-image-placeholder"><ImagePlus size={24} />Image needed</span>}
                      <span className={`admin-status is-${product.status}`}>{product.status}</span>
                    </div>
                    <div className="admin-product-card-body">
                      <span className="admin-product-category">
                        {product.isBulkOnly ? 'BTB · ' : 'BTC · '}
                        {product.primaryCategory}
                      </span>
                      <h2>{product.name || 'Untitled Product'}</h2>
                      <p className="admin-product-price">{formatPrice(product.price)} <small>{product.unitLabel || 'per piece'}</small></p>
                      <p className="admin-product-description">{product.description || 'No description.'}</p>
                      <div className="admin-product-actions">
                        <button type="button" onClick={() => navigate(`/admin/products/${encodeURIComponent(product.id)}/edit`)}>
                          <Pencil size={14} /> Edit
                        </button>
                        <button type="button" onClick={() => void changeProductStatus(product, product.status === 'published' ? 'draft' : 'published')}>
                          {product.status === 'published' ? <><Eye size={14} /> Unpublish</> : <><Check size={14} /> Publish</>}
                        </button>
                        <button type="button" className="is-delete" aria-label={`Delete ${product.name}`} onClick={() => void removeProduct(product)}><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="admin-empty-card"><Package size={25} /><h2>No products found</h2><p>Try a different search or add your first product.</p><button type="button" className="admin-primary-button" onClick={() => navigate('/admin/products/new')}><Plus size={16} /> Add product</button></div>}
          </section>
        )}

        {route.page === 'editor' && (
          <ProductEditor
            key={editingProduct ? editingProduct.id : 'new-product'}
            initialProduct={editingProduct}
            onSave={async (product) => {
              await saveCatalogProduct(product);
              await refreshCatalog();
              setNotice({
                kind: 'success',
                text: product.status === 'published' ? `“${product.name}” published successfully.` : `“${product.name}” saved as draft.`,
              });
              navigate('/admin/products');
            }}
            onCancel={() => navigate('/admin/products')}
          />
        )}
      </main>
    </div>
  );
}
