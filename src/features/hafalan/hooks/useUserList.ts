
import { useState, useCallback, useEffect } from 'react';
import type { UserSummary } from '../../../types.ts';
import { getAllUsers, deleteUser as serviceDeleteUser } from '../logic/hafalan.service.ts';

export const useUserList = () => {
    const [usersList, setUsersList] = useState<UserSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    // A failed load is not an empty profile list. Keeping the error
    // separate stops the UI from offering "Buat Profil Baru" over
    // data that may still exist but could not be read.
    const [loadError, setLoadError] = useState<string | null>(null);

    const refreshUsers = useCallback(async () => {
        setIsLoading(true);
        try {
            const users = await getAllUsers();
            setUsersList(users);
            setLoadError(null);
        } catch (e) {
            console.error("Failed to fetch users", e);
            setLoadError(
                e instanceof Error
                    ? e.message
                    : "Data hafalan tidak bisa dimuat. Data Anda tidak dihapus."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Initial Load
    useEffect(() => {
        refreshUsers();
    }, [refreshUsers]);

    // Returns the deleted profile summary (the service keeps a snapshot
    // so the deletion can be undone), or null when nothing was deleted.
    const handleDeleteUser = useCallback(async (userId: string) => {
        const deleted = await serviceDeleteUser(userId);
        await refreshUsers();
        return deleted;
    }, [refreshUsers]);

    return {
        usersList,
        isLoading,
        loadError,
        refreshUsers,
        handleDeleteUser
    };
};
