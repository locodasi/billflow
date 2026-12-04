'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { setUserTimeZone } from '@/lib/locale';

export default function TimeZoneDetector() {
    const router = useRouter();

    useEffect(() => {
        const timeZone = Intl.DateTimeFormat()
            .resolvedOptions()
            .timeZone;
    
        setUserTimeZone(timeZone).then((changed) => {
            if (changed) {
                router.refresh();
            }
        });
    }, [router]);

    return null;
}