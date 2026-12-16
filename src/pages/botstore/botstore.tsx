import React from 'react';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { load, save_types } from '@/external/bot-skeleton';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';

type TStoreBot = {
    name: string;
    description?: string;
    file: string;
};

const BOTS_BASE_PATH = '/bots/';
const BOTS_LIST_URL = `${BOTS_BASE_PATH}bots.json`;

export const BotStoreIcon = () => (
    <svg
        width='24'
        height='24'
        viewBox='0 0 24 24'
        fill='none'
        stroke='var(--text-general)'
        strokeWidth='1.6'
        strokeLinecap='round'
        strokeLinejoin='round'
        aria-hidden='true'
    >
        <path d='M4 9h16l-1.2 10.2a1.5 1.5 0 0 1-1.5 1.3H6.7a1.5 1.5 0 0 1-1.5-1.3L4 9z' />
        <path d='M8.5 9V7a3.5 3.5 0 0 1 7 0v2' />
    </svg>
);

const isSafeBotFile = (file: string) => /^[\w\-. ]+\.xml$/i.test(file) && !file.includes('..');

const BotStore = observer(() => {
    const { dashboard } = useStore();
    const { setActiveTab } = dashboard;

    const [bots, setBots] = React.useState<TStoreBot[]>([]);
    const [is_list_loading, setIsListLoading] = React.useState(true);
    const [list_error, setListError] = React.useState('');
    const [loading_bot, setLoadingBot] = React.useState<string | null>(null);
    const [status, setStatus] = React.useState<{ type: 'error' | 'info'; message: string } | null>(null);

    React.useEffect(() => {
        let is_mounted = true;
        fetch(BOTS_LIST_URL, { cache: 'no-cache' })
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(data => {
                if (!is_mounted) return;
                const list: TStoreBot[] = Array.isArray(data) ? data : Array.isArray(data?.bots) ? data.bots : [];
                setBots(list.filter(bot => bot && typeof bot.name === 'string' && typeof bot.file === 'string'));
            })
            .catch(() => {
                if (is_mounted) setListError(localize('Could not load the bot list. Please try again later.'));
            })
            .finally(() => {
                if (is_mounted) setIsListLoading(false);
            });
        return () => {
            is_mounted = false;
        };
    }, []);

    const loadXmlIntoBuilder = async (xml: string, file_name: string) => {
        const workspace = window.Blockly?.derivWorkspace;
        if (!workspace) {
            setStatus({
                type: 'error',
                message: localize('The Bot Builder is still loading. Please wait a moment and try again.'),
            });
            return false;
        }
        const result = await load({
            block_string: xml,
            file_name,
            workspace,
            from: save_types.LOCAL,
            drop_event: null,
            strategy_id: null,
            showIncompatibleStrategyDialog: false,
        });
        if (result?.error) {
            setStatus({ type: 'error', message: result.error });
            return false;
        }
        setStatus(null);
        setActiveTab(DBOT_TABS.BOT_BUILDER);
        return true;
    };

    const loadStoreBot = async (bot: TStoreBot) => {
        if (!isSafeBotFile(bot.file)) {
            setStatus({ type: 'error', message: localize('This bot file is not valid.') });
            return;
        }
        setLoadingBot(bot.file);
        try {
            const res = await fetch(`${BOTS_BASE_PATH}${encodeURIComponent(bot.file)}`, { cache: 'no-cache' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const xml = await res.text();
            await loadXmlIntoBuilder(xml, bot.name);
        } catch {
            setStatus({ type: 'error', message: localize('Could not load this bot. Please try again later.') });
        } finally {
            setLoadingBot(null);
        }
    };

    return (
        <div className='botstore'>
            <div className='botstore__inner'>
                <section className='botstore__section'>
                    <h2 className='botstore__title'>{localize('Official Store Bots')}</h2>
                    <p className='botstore__subtitle'>
                        {localize('Ready-made bots you can open in the Bot Builder with one tap.')}
                    </p>
                    {status && (
                        <p className={`botstore__status botstore__status--${status.type}`} role='alert'>
                            {status.message}
                        </p>
                    )}
                    {is_list_loading && <p className='botstore__empty'>{localize('Loading bots...')}</p>}
                    {!is_list_loading && list_error && <p className='botstore__empty'>{list_error}</p>}
                    {!is_list_loading && !list_error && bots.length === 0 && (
                        <p className='botstore__empty'>{localize('No bots are available yet.')}</p>
                    )}
                    {bots.length > 0 && (
                        <div className='botstore__grid'>
                            {bots.map(bot => (
                                <article className='botstore__card' key={bot.file}>
                                    <div className='botstore__card-body'>
                                        <h3 className='botstore__card-name'>{bot.name}</h3>
                                        {bot.description && (
                                            <p className='botstore__card-description'>{bot.description}</p>
                                        )}
                                    </div>
                                    <button
                                        type='button'
                                        className='botstore__button botstore__button--full'
                                        onClick={() => loadStoreBot(bot)}
                                        disabled={loading_bot !== null}
                                    >
                                        {loading_bot === bot.file ? localize('Loading...') : localize('Load Bot')}
                                    </button>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
});

export default BotStore;
