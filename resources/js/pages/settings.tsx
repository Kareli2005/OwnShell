import { Head } from '@inertiajs/react';
import AppearanceToggleTab from '@/components/appearance-tabs';
import Account from '@/components/settings/account';
import type { AccountProps } from '@/components/settings/account';
import Features from '@/components/settings/features';
import type { Feature } from '@/components/settings/features';
import ProjectsFolder from '@/components/settings/projects-folder';
import type { FolderProps } from '@/components/settings/projects-folder';
import Section from '@/components/settings/section';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    folder: FolderProps;
    features: Feature[];
};

const sections = [
    ['projects', 'Projects folder'],
    ['features', 'Features'],
    ['account', 'Account'],
    ['appearance', 'Appearance'],
];

export default function Settings({ account, folder, features }: Props) {
    return (
        <>
            <Head title="Settings" />
            <div className="flex w-full max-w-3xl flex-col gap-6 p-4">
                <nav aria-label="Settings" className="flex flex-wrap gap-4">
                    {sections.map(([id, title]) => (
                        <a
                            key={id}
                            href={`#${id}`}
                            className="text-sm underline-offset-4 hover:underline"
                        >
                            {title}
                        </a>
                    ))}
                </nav>

                <Section
                    id="projects"
                    title="Projects folder"
                    description="The folder that holds your projects"
                >
                    <ProjectsFolder {...folder} />
                </Section>

                <Section
                    id="features"
                    title="Features"
                    description="Turn parts of OwnShell on or off"
                >
                    <Features features={features} />
                </Section>

                <Section
                    id="account"
                    title="Account"
                    description="Your name, username and password"
                >
                    <Account {...account} />
                </Section>

                <Section
                    id="appearance"
                    title="Appearance"
                    description="How OwnShell looks in this browser"
                >
                    <AppearanceToggleTab />
                </Section>
            </div>
        </>
    );
}

Settings.layout = {
    breadcrumbs: [{ title: 'Settings', href: settings() }],
};
