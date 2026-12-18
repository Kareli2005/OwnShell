import {
    Bot,
    Code2,
    Container,
    FolderGit2,
    Keyboard,
    LayoutGrid,
    Rocket,
    Settings,
    Terminal,
} from 'lucide-react';
import { Code, Doc } from '@/components/docs/doc';
import TabbedPage from '@/layouts/page/tabbed-page';

const shortcuts = [
    ['Ctrl + S', 'Save the file'],
    ['Ctrl + P', 'Open a file by name'],
    ['Ctrl + B', 'Show or hide the files'],
    ['Alt + G', 'Show source control'],
    ['Ctrl + `', 'Show or hide the terminal'],
    ['Alt + N', 'New file'],
    ['Alt + W', 'Close the tab'],
    ['Alt + [ and Alt + ]', 'Previous and next tab'],
    ['F2', 'Rename the selected file'],
    ['Delete', 'Delete the selected file'],
    ['F1', 'All editor commands'],
];

export default function Docs() {
    return (
        <TabbedPage
            title="Docs"
            description="How to use OwnShell"
            tabs={[
                {
                    id: 'start',
                    title: 'Getting started',
                    icon: Rocket,
                    content: (
                        <>
                            <Doc
                                title="What OwnShell is"
                                description="A development workspace that runs on your own server"
                            >
                                <p>
                                    OwnShell gives you a code editor, terminals,
                                    Git and an AI coding agent in the browser.
                                    Your projects, files and processes stay on
                                    your server, and you reach them from any
                                    device.
                                </p>
                                <p>
                                    Everything is organised around{' '}
                                    <strong>projects</strong>. A project is a
                                    folder that lives in an{' '}
                                    <strong>environment</strong>: a folder on
                                    the server. You work in it with the
                                    permissions of your own account.
                                </p>
                            </Doc>
                            <Doc title="First steps">
                                <ol>
                                    <li>
                                        Sign in with an account of the server
                                        that is in the sudo group, and the setup
                                        code that the install script printed.
                                        Admins are the accounts in the sudo
                                        group.
                                    </li>
                                    <li>
                                        Turn on two-factor login. Admins need it
                                        to use anything else.
                                    </li>
                                    <li>
                                        Allow other accounts of the server on
                                        Settings, Users. Each of them runs{' '}
                                        <code>sh scripts/join.sh</code> once on
                                        the server to start their own worker.
                                    </li>
                                    <li>
                                        Create a project on the Projects page,
                                        or add an environment first on the
                                        Environments page (admins only).
                                    </li>
                                    <li>
                                        Open the project in the IDE or the agent
                                        from its row.
                                    </li>
                                    <li>
                                        Turn on two-factor login and set a
                                        domain in Settings.
                                    </li>
                                </ol>
                            </Doc>
                            <Doc title="Install and update">
                                <p>
                                    Needs Docker, Node 22.18 or newer, and a
                                    user in the <code>docker</code> group. Run
                                    this inside the cloned repository:
                                </p>
                                <Code>sudo sh scripts/setup.sh</Code>
                                <p>
                                    It prints the address, for example{' '}
                                    <code>http://SERVER-IP:8080</code>. To
                                    update, run the same command again and then:
                                </p>
                                <Code>
                                    sudo docker compose exec -u dev app npm run
                                    build
                                </Code>
                                <p>
                                    To install with a domain, run{' '}
                                    <code>
                                        sudo sh scripts/setup.sh your.domain
                                    </code>
                                    . More detail is in{' '}
                                    <code>docs/SETUP.md</code>.
                                </p>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'dashboard',
                    title: 'Dashboard',
                    icon: LayoutGrid,
                    content: (
                        <Doc
                            title="Dashboard"
                            description="The state of your server at a glance"
                        >
                            <ul>
                                <li>
                                    Server statistics such as host name, load,
                                    memory, disk and uptime.
                                </li>
                                <li>
                                    Your projects ordered by size, so you can
                                    see what takes the most space.
                                </li>
                                <li>
                                    If the server service can not be reached,
                                    the page shows the reason instead of the
                                    numbers.
                                </li>
                            </ul>
                        </Doc>
                    ),
                },
                {
                    id: 'projects',
                    title: 'Projects',
                    icon: FolderGit2,
                    content: (
                        <>
                            <Doc
                                title="Projects"
                                description="Every folder in every environment"
                            >
                                <ul>
                                    <li>
                                        <strong>New project</strong> creates a
                                        folder in the environment you pick.
                                        Names may use letters, numbers, dots,
                                        dashes and underscores.
                                    </li>
                                    <li>
                                        Open a project in the{' '}
                                        <strong>IDE</strong> or, when the
                                        environment has an agent, in the{' '}
                                        <strong>agent</strong>.
                                    </li>
                                    <li>
                                        Edit a project to rename it. Its open
                                        terminals close.
                                    </li>
                                    <li>
                                        Delete erases the folder permanently. By
                                        default you must type{' '}
                                        <code>delete-name</code> to confirm.
                                    </li>
                                    <li>
                                        A folder that holds the projects of an
                                        environment can not be deleted.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Switching projects">
                                <p>
                                    The IDE and agent headers have a project
                                    menu. It lists the projects of all
                                    environments and keeps you in the same mode.
                                </p>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'environments',
                    title: 'Environments',
                    icon: Container,
                    content: (
                        <>
                            <Doc
                                title="Environments"
                                description="Where projects run"
                            >
                                <ul>
                                    <li>
                                        A new install has one environment: the
                                        server itself. Its projects are in{' '}
                                        <code>/projects-name</code>.
                                    </li>
                                    <li>
                                        Admins add more environments: named
                                        folders that they can create with their
                                        own permissions.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Changing an environment">
                                <ul>
                                    <li>
                                        Changing the projects folder keeps the
                                        project files where they are.
                                    </li>
                                    <li>
                                        Deleting an environment erases its
                                        projects for every copy of OwnShell that
                                        uses the folder.
                                    </li>
                                    <li>
                                        The <strong>Agent</strong> field turns
                                        on the coding agent for the environment.
                                        Without it the agent page is not
                                        available there.
                                    </li>
                                </ul>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'ide',
                    title: 'IDE',
                    icon: Code2,
                    content: (
                        <>
                            <Doc
                                title="Editor and files"
                                description="Edit a project in the browser"
                            >
                                <ul>
                                    <li>
                                        The file tree supports creating,
                                        renaming, deleting and uploading files
                                        and folders.
                                    </li>
                                    <li>
                                        Files open in tabs in the Monaco editor,
                                        the editor of VS Code.
                                    </li>
                                    <li>
                                        <code>Ctrl + P</code> finds a file by
                                        name anywhere in the project.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc
                                title="Source control"
                                description="Open it with Alt + G"
                            >
                                <ul>
                                    <li>
                                        Initialise a repository, see changed
                                        files and lines, stage, unstage and
                                        commit. <code>Ctrl + Enter</code> in the
                                        message box commits.
                                    </li>
                                    <li>Switch branches and see the log.</li>
                                    <li>
                                        Pull and push with the sync buttons.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc
                                title="Keyboard shortcuts"
                                description="On a Mac, use Cmd instead of Ctrl"
                            >
                                <dl className="space-y-2">
                                    {shortcuts.map(([keys, action]) => (
                                        <div
                                            key={keys}
                                            className="flex justify-between gap-4"
                                        >
                                            <dt className="text-muted-foreground">
                                                {action}
                                            </dt>
                                            <dd className="font-mono text-xs whitespace-nowrap">
                                                {keys}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'terminal',
                    title: 'Terminal',
                    icon: Terminal,
                    content: (
                        <Doc
                            title="Terminal"
                            description="A real shell inside the project"
                        >
                            <ul>
                                <li>
                                    Show or hide it in the IDE with{' '}
                                    <code>Ctrl + `</code>. It starts in the
                                    project folder, running as your own account
                                    on the server.
                                </li>
                                <li>
                                    Each connection needs a short-lived token
                                    signed by OwnShell, so the terminal can not
                                    be reached without logging in.
                                </li>
                                <li>
                                    An admin can turn new terminal connections
                                    off in Settings → Features.
                                </li>
                            </ul>
                        </Doc>
                    ),
                },
                {
                    id: 'agent',
                    title: 'Agent',
                    icon: Bot,
                    content: (
                        <>
                            <Doc
                                title="Coding agent"
                                description="Chat with an AI agent that works in your project"
                            >
                                <p>
                                    The agent is Claude Code, installed and
                                    signed in by each user on the environment.
                                    Pick it in the environment settings, then
                                    open a project in the agent from the
                                    Projects page.
                                </p>
                                <ul>
                                    <li>
                                        Each chat is saved. Past chats are
                                        listed and can be resumed; the chat id
                                        is kept in the address.
                                    </li>
                                    <li>
                                        Messages sent while the agent is busy
                                        wait in a queue.
                                    </li>
                                    <li>
                                        Choose the model and how much effort it
                                        puts in from the composer.
                                    </li>
                                    <li>
                                        When the agent asks permission to run
                                        something, a card lets you allow or deny
                                        it.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Attachments and files">
                                <ul>
                                    <li>
                                        Attach images and files to a message.
                                        CSV, Excel, Word, PDF and text files can
                                        be previewed in the chat.
                                    </li>
                                    <li>
                                        Browse the project files and see the
                                        files the agent changed from the files
                                        panel.
                                    </li>
                                    <li>
                                        The branch menu shows and switches the
                                        Git branch, and the usage panel shows
                                        what the chat used.
                                    </li>
                                </ul>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'settings',
                    title: 'Settings',
                    icon: Settings,
                    content: (
                        <>
                            <Doc title="Users and permissions">
                                <ul>
                                    <li>
                                        Everyone signs in with their account on
                                        the server and its password. Change it
                                        with <code>passwd</code> on the server.
                                    </li>
                                    <li>
                                        Files, Git, terminals and the agent run
                                        as your own account, so you can only
                                        change what it may change.
                                    </li>
                                    <li>
                                        Admins choose on Users which accounts
                                        may sign in. Who is an admin is decided
                                        by the sudo group of the server, so
                                        removing someone from the group ends
                                        their admin rights. Only admins manage
                                        environments, users, network, features
                                        and access rules.
                                    </li>
                                    <li>
                                        Nothing runs as root. Every account
                                        works through a worker that runs under
                                        its own account.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Authentication">
                                <ul>
                                    <li>
                                        Two-factor login with an authenticator
                                        app, with recovery codes.
                                    </li>
                                    <li>
                                        Allow only chosen IP addresses, or only
                                        chosen locations. The location rule
                                        needs HTTPS.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Network">
                                <ul>
                                    <li>
                                        Set the domain and choose the
                                        certificate: self-signed, your own, or
                                        Let&apos;s Encrypt.
                                    </li>
                                    <li>
                                        Change the web server ports. A change
                                        that fails is undone.
                                    </li>
                                    <li>
                                        Turn off direct access by port once the
                                        domain works, because it is plain HTTP.
                                    </li>
                                    <li>
                                        Saving needs the password of your
                                        account on the server.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="Features and account">
                                <ul>
                                    <li>
                                        <strong>Terminal</strong> allows new
                                        terminal connections.
                                    </li>
                                    <li>
                                        <strong>Confirm before deleting</strong>{' '}
                                        asks you to type{' '}
                                        <code>delete-name</code>. When off, one
                                        click deletes permanently.
                                    </li>
                                    <li>
                                        Account changes your name. Appearance
                                        sets light, dark or system theme.
                                    </li>
                                </ul>
                            </Doc>
                            <Doc title="If you are locked out">
                                <p>
                                    Remove the IP and location rules, or delete
                                    all accounts so that the next admin of the
                                    server to sign in sets OwnShell up again:
                                </p>
                                <Code>
                                    {`sudo docker compose exec -u dev app php artisan ownshell:reset-access
sudo docker compose exec -u dev app php artisan ownshell:reset-account`}
                                </Code>
                            </Doc>
                        </>
                    ),
                },
                {
                    id: 'shortcuts',
                    title: 'Tips',
                    icon: Keyboard,
                    content: (
                        <Doc title="Tips">
                            <ul>
                                <li>
                                    OwnShell installs as an app on a phone or
                                    tablet from the browser menu.
                                </li>
                                <li>
                                    Several copies can run on one server. Each
                                    has its own containers, database, keys and
                                    folders. See <code>docs/SETUP.md</code>.
                                </li>
                                <li>
                                    Automatic updates can be set up with{' '}
                                    <code>scripts/deploy.sh</code> and cron.
                                </li>
                                <li>
                                    Behind a proxy other than Cloudflare, change
                                    the trusted ranges in{' '}
                                    <code>docker/proxy/nginx.conf</code>.
                                </li>
                            </ul>
                        </Doc>
                    ),
                },
            ]}
        />
    );
}
