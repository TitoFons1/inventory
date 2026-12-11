// Cadenas comunes de la interfaz. Los textos propios de cada pantalla viven junto a ella.
export const es = {
  appName: 'Organizador del piso',

  nav: {
    list: 'Lista',
    inventory: 'Inventario',
    expenses: 'Gastos',
    household: 'Piso',
    main: 'Principal',
    skip: 'Saltar al contenido',
  },

  common: {
    save: 'Guardar',
    cancel: 'Cancelar',
    close: 'Cerrar',
    back: 'Volver',
    delete: 'Borrar',
    edit: 'Editar',
    add: 'Añadir',
    create: 'Crear',
    undo: 'Deshacer',
    retry: 'Reintentar',
    loading: 'Cargando…',
    copy: 'Copiar',
    copied: 'Copiado',
    you: 'tú',
    offline: 'Sin conexión: ves los últimos datos guardados. Lo que marques se enviará al volver.',
    errors: {
      offline: 'Sin conexión. Se enviará cuando vuelvas a tener red.',
      generic: 'Algo ha ido mal. Inténtalo de nuevo.',
    },
  },

  status: {
    ok: 'Hay',
    low: 'Queda poco',
    lowShort: 'Poco',
    out: 'Falta',
    onList: 'En la lista',
    error: 'No se puede contactar con el servidor',
  },

  auth: {
    loginTitle: 'Inicia sesión',
    registerTitle: 'Crea tu cuenta',
    welcome: 'Compras, inventario y gastos del piso, compartidos.',
    email: 'Correo electrónico',
    password: 'Contraseña',
    passwordHint: 'Mínimo 8 caracteres.',
    name: 'Tu nombre',
    login: 'Entrar',
    register: 'Crear cuenta',
    logout: 'Cerrar sesión',
    noAccount: '¿No tienes cuenta?',
    haveAccount: '¿Ya tienes cuenta?',
    invalid: 'Correo o contraseña incorrectos.',
    signupClosed: 'El registro está cerrado. Pide a quien administra la app que te cree la cuenta.',
    checking: 'Comprobando la sesión…',
  },

  notFound: {
    title: 'Página no encontrada',
    body: 'Esta dirección no existe.',
    goHome: 'Ir a la lista',
  },

  crash: {
    title: 'Algo ha fallado',
    body: 'Recarga la página. Tus datos están a salvo.',
    reload: 'Recargar',
  },
};
