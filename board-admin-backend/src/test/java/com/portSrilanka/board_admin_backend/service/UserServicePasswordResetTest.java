package com.portSrilanka.board_admin_backend.service;

import com.portSrilanka.board_admin_backend.entity.User;
import com.portSrilanka.board_admin_backend.repository.RoleRepository;
import com.portSrilanka.board_admin_backend.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class UserServicePasswordResetTest {
    @Test
    void emailsResetLinkWithoutReplacingExistingPassword() {
        UserRepository users = mock(UserRepository.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        PasswordResetService resets = mock(PasswordResetService.class);
        User user = new User();
        user.setId(7L);
        user.setUsername("board-user");
        user.setPassword("existing-hash");
        when(users.findById(7L)).thenReturn(Optional.of(user));
        UserService service = new UserService(users, mock(RoleRepository.class), encoder,
                mock(AuditService.class), mock(FileStorageService.class), resets);

        assertEquals("Password reset link sent.", service.resetPassword(7L));
        verify(resets).sendAdminResetEmail(user);
        assertEquals("existing-hash", user.getPassword());
        verify(users, never()).save(any());
        verifyNoInteractions(encoder);
    }
}
