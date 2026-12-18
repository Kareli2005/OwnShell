import { Form } from '@inertiajs/react';
import Field from '@/components/field';
import Section from '@/components/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { account as updateAccount } from '@/routes/settings';

export type AccountProps = {
    name: string;
    username: string;
};

export default function Account({ name, username }: AccountProps) {
    return (
        <Form {...updateAccount.form()} options={{ preserveScroll: true }}>
            {({ processing, errors }) => (
                <Section
                    title="Profile"
                    description="You sign in with your account on the server. Change its password there with passwd."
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
                    <Field id="username" label="Username on the server">
                        <Input id="username" value={username} readOnly />
                    </Field>
                </Section>
            )}
        </Form>
    );
}
