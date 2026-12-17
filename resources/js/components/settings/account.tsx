import { Form } from '@inertiajs/react';
import Field from '@/components/field';
import Section from '@/components/section';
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
        <>
            <Form
                {...updateAccount.form()}
                options={{ preserveScroll: true }}
                resetOnSuccess={['current_password']}
            >
                {({ processing, errors }) => (
                    <Section
                        title="Profile"
                        description="Your name and the username you log in with"
                        footer={<Button disabled={processing}>Save</Button>}
                    >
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
                    </Section>
                )}
            </Form>

            <Form
                {...password.form()}
                options={{ preserveScroll: true }}
                resetOnSuccess
            >
                {({ processing, errors }) => (
                    <Section
                        title="Password"
                        description="Changing it logs out your other devices"
                        footer={
                            <Button disabled={processing}>
                                Change password
                            </Button>
                        }
                    >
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
                    </Section>
                )}
            </Form>
        </>
    );
}
