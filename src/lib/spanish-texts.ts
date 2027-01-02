/**
 * The core's own default texts, in Spanish, and the switches beside them: what src/lib/content-defaults.ts gives
 * when the store has none for its first language. Grouped by document.
 */

/** Cart texts added after the first launch. The cart schema and the cart layout both fall back to these. */
export const SPANISH_CART_TEXTS = {
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació el carrito',
  undoLabel: 'Deshacer',
  priceChanged: 'Cambió el precio: {title} ahora cuesta {price}',
  itemRemoved: 'Se quitó {title}: ya no está disponible',
} as const;

/** Texts of the short buy bar and of the question asked before ordering one product with a filled cart. */
export const SPANISH_BUY_TEXTS = {
  orderNow: 'Pedir solo esto',
  addCountToCart: 'Agregar {count} al carrito',
  askTitle: {
    one: 'Ya tienes {count} producto en tu carrito',
    many: 'Ya tienes {count} productos en tu carrito',
  },
  askQuestion: '¿Cómo quieres pedir {product}?',
  askAdd: 'Agregarlo a mi carrito',
  askViewCart: 'Ver mi carrito',
  askCancel: 'Cancelar',
};

/** The grouped defaults: settings files by their name, pages by their template. */
export const SPANISH_TEXTS = {
  settings: {
    header: {
      skipLabel: 'Saltar al contenido',
      aria: {
        logo: '{store}, ir al inicio',
        nav: 'Principal',
        cart: 'Abrir carrito',
        menu: 'Abrir menú',
      },
      theme: {
        toLight: 'Activar modo claro',
        toDark: 'Activar modo oscuro',
      },
    },
    'nav-drawer': {
      ariaDrawer: 'Navegación',
      ariaNav: 'Principal',
      ariaClose: 'Cerrar menú',
    },
    'product-card': {
      ariaAdd: 'Agregar {title} al carrito',
      ariaChoose: 'Elegir opciones de {title}',
      ariaSoldOut: '{title}: agotado',
    },
    search: {
      openLabel: 'Buscar productos',
      closeLabel: 'Cerrar búsqueda',
      inputLabel: 'Buscar productos',
      resultsLabel: 'Resultados de la búsqueda',
      escHint: 'Esc',
      ariaClear: 'Borrar búsqueda',
      viewAllBaseLabel: 'Ver todos los resultados',
    },
    cart: {
      ariaDrawer: 'Carrito de compras',
      ariaClear: 'Vaciar carrito',
      ariaClose: 'Cerrar carrito',
      ariaRemove: 'Quitar {title} del carrito',
      ariaDecrease: 'Reducir cantidad de {title}',
      ariaIncrease: 'Aumentar cantidad de {title}',
      ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
      checkoutPreparing: 'Preparando pedido…',
      checkoutFailedPrefix: 'No se pudo completar el pedido: ',
      checkoutUnavailable: 'El pedido no está disponible en este momento.',
    },
    whatsapp: {
      missingPhoneMessage:
        'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
      orderRefTemplate: 'Pedido: {ref}',
      lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
      lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
      totalTemplate: 'Total: {total}',
    },
    site: {
      titleSeparator: '—',
      newTabHint: '(se abre en una pestaña nueva)',
    },
    analytics: {
      consentRequired: false,
    },
  },
  pages: {
    product: {
      breadcrumbLabel: 'Ruta de navegación',
      unavailableLabel: 'Agotado',
      benefitsTitle: 'Beneficios',
      quantityLabel: 'Cantidad',
      quantityDecrease: 'Restar uno',
      quantityIncrease: 'Sumar uno',
      mobileBar: 'compact',
      imageZoom: true,
      zoomInLabel: 'Ampliar foto',
      zoomOutLabel: 'Reducir foto',
      photoButtonLabel: 'Ver foto {n} de {total}',
    },
    collection: {
      breadcrumbLabel: 'Ruta de navegación',
      categoriesLabel: 'Categorías',
    },
    search: {
      breadcrumbLabel: 'Ruta de navegación',
    },
    info: {
      breadcrumbLabel: 'Ruta de navegación',
    },
  },
} as const;
