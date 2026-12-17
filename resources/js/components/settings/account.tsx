import { Form } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { account as updateAccount, password } from '@/routes/settings';

export type AccountProps = {
    name: string;
    username: string;
};

function PasswordField({
    id,
    name,
    label,
    error,
}: {
    id: string;
    name: string;
    label: string;
    error?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <PasswordInput id={id} name={name} required />
            <InputError message={error} />
        </div>
    );
}

export default function Account({ name, username }: AccountProps) {
    return (
        <div className="grid gap-8 md:grid-cols-2 md:divide-x">
            <Form
                {...updateAccount.form()}
                options={{ preserveScroll: true }}
                resetOnSuccess={['current_password']}
                className="space-y-4"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="name">Name</Label>
                            <Input
                                id="name"
                                name="name"
                                defaultValue={name}
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="username">Username</Label>
                            <Input
                                id="username"
                                name="username"
                                defaultValue={username}
                                required
                            />
                            <InputError message={errors.username} />
                        </div>
                        <PasswordField
                            id="account_password"
                            name="current_password"
                            label="Current password"
                            error={errors.current_password}
                        />
                        <Button disabled={processing}>Save account</Button>
                    </>
                )}
            </Form>

            <Form
                {...password.form()}
                options={{ preserveScroll: true }}
                resetOnSuccess
                className="space-y-4 md:pl-8"
            >
                {({ processing, errors }) => (
                    <>
                        <PasswordField
                            id="current_password"
                            name="current_password"
                            label="Current password"
                            error={errors.current_password}
                        />
                        <PasswordField
                            id="password"
                            name="password"
                            label="New password"
                            error={errors.password}
                        />
                        <PasswordField
                            id="password_confirmation"
                            name="password_confirmation"
                            label="Confirm new password"
                        />
                        <Button disabled={processing}>Change password</Button>
                    </>
                )}
            </Form>
        </div>
    );
}
