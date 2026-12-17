import { Form, Head } from '@inertiajs/react';
import Field from '@/components/field';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/register';

export default function Register() {
    return (
        <>
            <Head title="Create account" />
            <Form
                {...store.form()}
                resetOnError={['password', 'password_confirmation']}
                className="grid gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <Field
                            id="username"
                            label="Username"
                            error={errors.username}
                        >
                            <Input
                                id="username"
                                name="username"
                                autoComplete="username"
                                autoFocus
                                required
                            />
                        </Field>
                        <Field
                            id="password"
                            label="Password"
                            error={errors.password}
                        >
                            <PasswordInput
                                id="password"
                                name="password"
                                autoComplete="new-password"
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                At least 12 characters, with upper and lower
                                case letters, a number and a symbol.
                            </p>
                        </Field>
                        <Field
                            id="password_confirmation"
                            label="Confirm password"
                        >
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                autoComplete="new-password"
                                required
                            />
                        </Field>
                        <Button disabled={processing}>
                            {processing && <Spinner />}
                            Create account
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Create your account',
    description: 'This is the only account on this OwnShell',
};
