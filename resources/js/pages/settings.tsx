import { Head } from '@inertiajs/react';
import { Folder, Palette, ToggleRight, UserRound } from 'lucide-react';
import Heading from '@/components/heading';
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
    { id: 'projects', title: 'Projects folder', icon: Folder },
    { id: 'features', title: 'Features', icon: ToggleRight },
    { id: 'account', title: 'Account', icon: UserRound },
    { id: 'appearance', title: 'Appearance', icon: Palette },
];

export default function Settings({ account, folder, features }: Props) {
    return (
        <>
            <Head title="Settings" />
            <div className="mx-auto w-full max-w-5xl p-4 md:p-6">
                <Heading
                    title="Settings"
                    description="Everything about your workspace in one place"
                />

                <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                    <nav
                        aria-label="Settings"
                        className="flex shrink-0 flex-wrap gap-1 lg:sticky lg:top-4 lg:w-48 lg:flex-col"
                    >
                        {sections.map(({ id, title, icon: Icon }) => (
                            <a
                                key={id}
                                href={`#${id}`}
                                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                                <Icon className="size-4" />
                                {title}
                            </a>
                        ))}
                    </nav>

                    <div className="flex min-w-0 flex-1 flex-col gap-6">
                        <Section
                            id="projects"
                            icon={Folder}
                            title="Projects folder"
                            description="The folder that holds your projects"
                        >
                            <ProjectsFolder {...folder} />
                        </Section>

                        <Section
                            id="features"
                            icon={ToggleRight}
                            title="Features"
                            description="Turn parts of OwnShell on or off"
                        >
                            <Features features={features} />
                        </Section>

                        <Section
                            id="account"
                            icon={UserRound}
                            title="Account"
                            description="Your name, username and password"
                        >
                            <Account {...account} />
                        </Section>

                        <Section
                            id="appearance"
                            icon={Palette}
                            title="Appearance"
                            description="How OwnShell looks in this browser"
                        >
                            <AppearanceToggleTab />
                        </Section>
                    </div>
                </div>
            </div>
        </>
    );
}

Settings.layout = {
    breadcrumbs: [{ title: 'Settings', href: settings() }],
};
