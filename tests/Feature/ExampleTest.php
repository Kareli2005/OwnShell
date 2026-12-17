<?php

test('the first page leads to the dashboard', function () {
    $this->get(route('home'))->assertRedirect('/dashboard');
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});
