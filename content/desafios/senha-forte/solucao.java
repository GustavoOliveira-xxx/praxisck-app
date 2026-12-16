import java.util.Scanner;

public class Main {
    static boolean temTamanho(String s) {
        return s.length() >= 8;
    }

    static boolean temMaiuscula(String s) {
        for (int i = 0; i < s.length(); i++) {
            if (Character.isUpperCase(s.charAt(i))) {
                return true;            // achou, não precisa olhar o resto
            }
        }
        return false;
    }

    static boolean temDigito(String s) {
        for (int i = 0; i < s.length(); i++) {
            if (Character.isDigit(s.charAt(i))) {
                return true;
            }
        }
        return false;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String senha = sc.nextLine();
        boolean t = temTamanho(senha), m = temMaiuscula(senha), d = temDigito(senha);
        if (t && m && d) {
            System.out.println("Senha forte");
        }
        if (!t) {
            System.out.println("Falta: 8 caracteres");
        }
        if (!m) {
            System.out.println("Falta: letra maiúscula");
        }
        if (!d) {
            System.out.println("Falta: dígito");
        }
    }
}
