import { useQuery } from '@tanstack/react-query';
import {
  appConfigSchema,
  balanceSchema,
  billSchema,
  householdSchema,
  inventorySchema,
  meSchema,
  monthExpensesSchema,
  type Household,
  type Member,
} from '@piso/shared';
import { useMemo } from 'react';
import { z } from 'zod';
import { api } from '../lib/api';
import { keys } from '../lib/query';

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api.get('/api/v1/me', meSchema),
    retry: false,
  });
}

/** Para las pantallas de acceso: ¿hay ya una sesion abierta? (sin reintentos ni ruido). */
export function useHasSession() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api.get('/api/v1/me', meSchema),
    retry: false,
    staleTime: 0,
  });
}

export function useAppConfig() {
  return useQuery({
    queryKey: keys.config,
    queryFn: () => api.get('/api/v1/config', appConfigSchema),
    staleTime: Infinity,
  });
}

export function useHousehold() {
  return useQuery({
    queryKey: keys.household,
    queryFn: () => api.get('/api/v1/household', householdSchema),
  });
}

export function useInventory() {
  return useQuery({
    queryKey: keys.inventory,
    queryFn: () => api.get('/api/v1/inventory', inventorySchema),
  });
}

export function useMonthExpenses(month: string) {
  return useQuery({
    queryKey: keys.expenses(month),
    queryFn: () => api.get(`/api/v1/expenses?month=${month}`, monthExpensesSchema),
    placeholderData: (previous) => previous,
  });
}

export function useBalance() {
  return useQuery({
    queryKey: keys.balance,
    queryFn: () => api.get('/api/v1/balance', balanceSchema),
  });
}

export function useBills() {
  return useQuery({
    queryKey: keys.bills,
    queryFn: () => api.get('/api/v1/bills', z.array(billSchema)),
  });
}

export interface People {
  me: string;
  /** Quien vive ahora en el piso, en orden de llegada. */
  active: Member[];
  /** Nombre de cualquiera que viva o haya vivido en el piso. */
  nameOf: (userId: string) => string;
}

/** Miembros del piso con utilidades de nombre («tú» para quien usa la app). */
export function usePeople(): People | null {
  const me = useMe();
  const household = useHousehold();
  return useMemo(() => peopleOf(me.data?.user.id, household.data), [me.data, household.data]);
}

export function peopleOf(
  myId: string | undefined,
  household: Household | undefined,
): People | null {
  if (!myId || !household) return null;
  const byId = new Map(household.members.map((m) => [m.userId, m]));
  return {
    me: myId,
    active: household.members.filter((m) => m.leftAt === null),
    nameOf: (userId) => byId.get(userId)?.name ?? 'Alguien',
  };
}
