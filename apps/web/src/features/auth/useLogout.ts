import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import { wipeLocalCache } from '../../lib/query';

/** Cierra la sesion y borra todo lo guardado en el dispositivo. */
export function useLogout() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    try {
      await api.post('/api/v1/auth/sign-out', null);
    } catch {
      /* sin red: al menos se borra lo local */
    }
    await wipeLocalCache(client);
    navigate('/login', { replace: true });
  };
}
