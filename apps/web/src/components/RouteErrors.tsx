import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { es } from '../i18n/es';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-semibold">{es.notFound.title}</h1>
      <p className="text-fg-muted">{es.notFound.body}</p>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-contrast"
      >
        {es.notFound.goHome}
      </Link>
    </div>
  );
}

/** `errorElement` de las rutas: 404 de router o un fallo inesperado de render. */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-sm flex-col items-center gap-3 px-4 py-16 text-center"
    >
      <h1 className="text-2xl font-semibold">{es.crash.title}</h1>
      <p className="text-fg-muted">{es.crash.body}</p>
      <button
        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-contrast"
        onClick={() => window.location.reload()}
      >
        {es.crash.reload}
      </button>
    </div>
  );
}
