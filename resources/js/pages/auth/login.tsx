import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';

type Props = {
    status?: string;
    settingUp?: boolean;
};

export default function Login({ status, settingUp }: Props) {
    return (
        <>
            <Head title="Log in" />

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
                                    type="text"
                                    name="username"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="username"
                                    placeholder="Your username on the server"
                                />
                                <InputError message={errors.username} />
                            </div>

                            {settingUp && (
                                <div className="grid gap-2">
                                    <Label htmlFor="setup_code">
                                        Setup code
                                    </Label>
                                    <Input
                                        id="setup_code"
                                        type="text"
                                        name="setup_code"
                                        required
                                        autoComplete="off"
                                        tabIndex={3}
                                        placeholder="Printed by the setup script"
                                    />
                                    <InputError message={errors.setup_code} />
                                </div>
                            )}

                            <div className="grid gap-2">
                                <div className="flex items-center">
                                    <Label htmlFor="password">Password</Label>
                                </div>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="Password"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <Button
                                type="submit"
                                className="mt-4 w-full"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Log in
                            </Button>
                        </div>
                    </>
                )}
            </Form>

            <p className="text-center text-sm text-muted-foreground">
                {settingUp
                    ? 'The first sign-in sets up OwnShell. Use an account of this server that is in the sudo group, and the setup code that the install script printed. Get a new one with: php artisan ownshell:setup-code'
                    : 'Use your account on this server. An admin has to allow it first.'}
            </p>

            {status && (
                <div className="mb-4 text-center text-sm font-medium text-green-600">
                    {status}
                </div>
            )}
        </>
    );
}

Login.layout = {
    title: 'Log in to your account',
    description:
        'Enter the username and password of your account on this server',
};
