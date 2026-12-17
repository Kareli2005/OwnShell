import { Form } from '@inertiajs/react';
import Field from '@/components/field';
import Group from '@/components/settings/group';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
        <Field id={id} label={label} error={error}>
            <PasswordInput id={id} name={name} required />
        </Field>
    );
}

export default function Account({ name, username }: AccountProps) {
    return (
        <div className="max-w-md space-y-12">
            <Group title="Profile">
                <Form
                    {...updateAccount.form()}
                    options={{ preserveScroll: true }}
                    resetOnSuccess={['current_password']}
                    className="space-y-4"
                >
                    {({ processing, errors }) => (
                        <>
                            <Field id="name" label="Name" error={errors.name}>
                                <Input
                                    id="name"
                                    name="name"
                                    defaultValue={name}
                                    required
                                />
                            </Field>
                            <Field
                                id="username"
                                label="Username"
                                error={errors.username}
                            >
                                <Input
                                    id="username"
                                    name="username"
                                    defaultValue={username}
                                    required
                                />
                            </Field>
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
            </Group>

            <Group title="Password">
                <Form
                    {...password.form()}
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    className="space-y-4"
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
                            <Button disabled={processing}>
                                Change password
                            </Button>
                        </>
                    )}
                </Form>
            </Group>
        </div>
    );
}
