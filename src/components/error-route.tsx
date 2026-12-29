import { NotFoundPage } from '@/components/ui/not-found-page';
import { useLocale } from '@/contexts/locale-context';
import { ROUTES } from '@/utils/routes';

export function ErrorRoute() {
	const { t } = useLocale();
	return (
		<NotFoundPage
			title={t('pages.error.title')}
			description={t('pages.error.description')}
			backTo={ROUTES.home}
			backLabel={t('pages.error.back-home')}
		/>
	);
}
